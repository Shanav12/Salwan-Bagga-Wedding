import {
  lookupGuest,
  lookupExistingRsvps,
  lookupNamesByGuestIds,
  saveRsvps,
  notifyGoogleSheets,
  updateGuestPartyMembers,
  createGuest,
  updateGuestMemberName,
  upsertGuestForMember,
} from "./rsvp";
import { EVENTS } from "../weddingConstants";

export const MAX_UNLISTED_PARTY = 2;

/** The screens of the RSVP dialog, in the order a guest usually sees them. */
export const STEP = {
  NAME: "name",
  ON_FILE: "on-file",
  ATTENDING: "attending",
  EVENTS: "events",
  DECLINED: "declined",
  DONE: "done",
};

export function answersForAllEvents(value) {
  const answers = {};
  for (const event of EVENTS) {
    answers[event.key] = value;
  }
  return answers;
}

export function newMember(name = "", id = null) {
  return { name, id, events: answersForAllEvents(null), dietary: "" };
}

export function fullName(firstName, lastName) {
  return `${firstName.trim()} ${lastName.trim()}`.toLowerCase();
}

function splitName(name) {
  const words = name.trim().split(" ");
  return { firstName: words[0], lastName: words.slice(1).join(" ") };
}

const hasName = (member) => member.name.trim() !== "";

function answers(member) {
  return EVENTS.map((event) => member.events[event.key]);
}

/** True when every named member has answered every event. */
export function allAnswered(members) {
  return members
    .filter(hasName)
    .every((member) => answers(member).every((a) => a === true || a === false));
}

/** True when every named member said no to every event. */
export function hasDeclinedAll(members) {
  return members
    .filter(hasName)
    .every((member) => answers(member).every((a) => a === false));
}

/** True if anything has been filled in, so closing would lose work. */
export function hasProgress(members) {
  return members.some(
    (member) =>
      answers(member).some((a) => a !== null) || member.dietary.trim() !== "",
  );
}

/** The state for someone who typed a name that isn't on the guest list. */
function partyOfOne(name) {
  return {
    isUnlisted: true,
    guestDocId: null,
    guestCount: 1,
    members: [newMember(name)],
    isDraft: false,
    step: STEP.ATTENDING,
  };
}

/**
 * A guest doc stores the party as a list of the *other* members' ids, plus
 * `guestCount` (how many people the invite covers, including this guest).
 * Returns one id per seat, with the guest first. Seats nobody has filled in
 * yet are null.
 */
function seatIds(guestDoc) {
  const otherIds = Array.isArray(guestDoc.partyMemberIds)
    ? guestDoc.partyMemberIds
    : [];
  const guestCount = guestDoc.guestCount ?? otherIds.length + 1;

  const ids = [guestDoc.guestId ?? null];
  for (let seat = 1; seat < guestCount; seat++) {
    ids.push(otherIds[seat - 1] ?? null);
  }
  return ids;
}

/** Copies a saved RSVP's answers onto a member (if they have one). */
function applySavedRsvp(member, savedRsvp) {
  if (!savedRsvp) return member;

  const events = { ...member.events };
  for (const event of EVENTS) {
    const saved = savedRsvp.events?.[event.key];
    if (saved !== undefined) events[event.key] = saved;
  }
  return { ...member, events, dietary: savedRsvp.dietaryRestrictions ?? "" };
}

/**
 * Looks a guest up by name. Returns the state the RSVP flow should move to:
 * - not on the list -> a party of one (they're still invited)
 * - on the list -> their whole party, with any answers they already saved
 */
export async function findParty(firstName, lastName) {
  const name = fullName(firstName, lastName);

  const matches = await lookupGuest(firstName, lastName);
  if (!matches) return partyOfOne(name);

  const guestDoc = matches.docs[0];
  const ids = seatIds(guestDoc.data());

  // Everyone except the guest is stored by id only, so fetch their names.
  const otherIds = ids.slice(1).filter((id) => id !== null);
  const namesById =
    otherIds.length > 0 ? await lookupNamesByGuestIds(otherIds) : {};
  const names = ids.map((id, seat) => {
    if (seat === 0) return name;
    return namesById[id] ?? "";
  });

  // Only members with an id and a name can have an RSVP on file.
  const idsToCheck = ids.filter((id, seat) => id && names[seat] !== "");
  const savedRsvps = await lookupExistingRsvps(idsToCheck);

  const members = ids.map((id, seat) =>
    applySavedRsvp(newMember(names[seat], id), savedRsvps[id]),
  );
  const saved = Object.values(savedRsvps);

  return {
    isUnlisted: false,
    guestDocId: guestDoc.id,
    guestCount: ids.length,
    members,
    isDraft: saved.some((rsvp) => rsvp.isDraft),
    step: saved.length > 0 ? STEP.ON_FILE : STEP.ATTENDING,
  };
}

/**
 * Saves guest docs for the party, creating any that don't exist yet.
 * Returns the id of the main guest's doc and the members with their ids filled in.
 */
export async function persistParty({
  firstName,
  lastName,
  members,
  guestDocId,
  guestCount,
}) {
  const ids = members.map((member) => member.id);

  // A guest who wasn't on the list has no doc yet, so make one.
  let mainDocId = guestDocId;
  if (!mainDocId) {
    mainDocId = await createGuest(firstName, lastName);
    ids[0] = mainDocId;
  }

  // Everyone after the first is an extra guest whose name the user can edit.
  const extras = members.slice(1);
  await Promise.all(
    extras.map(async (member, index) => {
      const seat = index + 1;
      if (!hasName(member)) return;

      const { firstName: first, lastName: last } = splitName(member.name);
      if (ids[seat]) {
        await updateGuestMemberName(ids[seat], first, last);
      } else {
        ids[seat] = await upsertGuestForMember(
          first,
          last,
          members.length,
          ids[0],
        );
      }
    }),
  );

  // Record who is in the party. Never shrink guestCount: a listed guest keeps
  // the number of seats they were invited with, even if some are blank.
  const otherIds = ids.slice(1).map((id) => id ?? null);
  await updateGuestPartyMembers(
    mainDocId,
    otherIds,
    Math.max(members.length, guestCount),
  );

  const membersWithIds = members.map((member, i) => ({
    ...member,
    id: ids[i],
  }));
  return { docId: mainDocId, members: membersWithIds };
}

/** Turns members into the documents stored in the "rsvps" collection. */
function toRsvpDocs(members, submittedBy, isDraft) {
  return members.filter(hasName).map((member) => {
    const events = {};
    for (const event of EVENTS) {
      const answer = member.events[event.key];
      events[event.key] = isDraft ? (answer ?? null) : answer;
    }
    return {
      name: member.name.trim().toLowerCase(),
      guestId: member.id,
      events,
      dietaryRestrictions: member.dietary.trim(),
      submittedBy,
    };
  });
}

/** Saves a half-finished (or, if isDraft is false, unchanged) RSVP. */
export function saveDraftRsvps(members, submittedBy, isDraft) {
  return saveRsvps(toRsvpDocs(members, submittedBy, isDraft), isDraft);
}

/** Saves the final RSVP and sends a copy to the Google Sheet. */
export async function submitRsvps(members, submittedBy) {
  const rsvpDocs = toRsvpDocs(members, submittedBy, false);
  await saveRsvps(rsvpDocs);
  notifyGoogleSheets({ submittedBy, members: rsvpDocs });
}
