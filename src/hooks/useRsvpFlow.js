import { useState } from "react";
import {
  MAX_UNLISTED_PARTY,
  STEP,
  allAnswered,
  answersForAllEvents,
  findParty,
  fullName,
  hasDeclinedAll,
  hasProgress,
  newMember,
  persistParty,
  saveDraftRsvps,
  submitRsvps,
} from "../api/party";

const INITIAL_STATE = {
  open: false,
  confirmingClose: false,
  step: STEP.NAME,
  error: "",
  submitting: false,
  firstName: "",
  lastName: "",
  members: [],
  guestDocId: null,
  guestCount: 1,
  isDraft: false,
  isUnlisted: false,
};

export function useRsvpFlow() {
  const [state, setState] = useState(INITIAL_STATE);
  const { step, firstName, lastName, members, isDraft } = state;
  const submittedBy = fullName(firstName, lastName);

  const update = (changes) =>
    setState((current) => ({ ...current, ...changes }));

  const updateMember = (index, change) =>
    setState((current) => ({
      ...current,
      members: current.members.map((member, i) =>
        i === index ? change(member) : member,
      ),
    }));

  const saveGuests = async () => {
    const { docId, members: savedMembers } = await persistParty(state);
    update({ guestDocId: docId, members: savedMembers });
    return savedMembers;
  };

  const lookup = async () => {
    if (!firstName.trim() || !lastName.trim()) return;
    update({ error: "" });
    update(await findParty(firstName, lastName));
  };

  const decline = async () => {
    update({ error: "", submitting: true });
    try {
      const savedMembers = await saveGuests();
      const declinedMembers = savedMembers.map((member) => ({
        ...member,
        events: answersForAllEvents(false),
      }));
      await submitRsvps(declinedMembers, submittedBy);
      update({ members: declinedMembers, step: STEP.DECLINED });
    } catch (err) {
      console.error(err);
      update({ error: "Something went wrong. Please try again." });
    } finally {
      update({ submitting: false });
    }
  };

  const submit = async () => {
    if (!allAnswered(members)) {
      update({
        error: "Please select attendance for every event and party member.",
      });
      return;
    }
    update({ error: "", submitting: true });
    try {
      const savedMembers = await saveGuests();
      await submitRsvps(savedMembers, submittedBy);
      update({ step: STEP.DONE });
    } catch (err) {
      console.error(err);
      update({ error: "Something went wrong, please try again!" });
    } finally {
      update({ submitting: false });
    }
  };

  const closeNow = () => setState(INITIAL_STATE);

  // Ask before closing if they'd lose answers they've already filled in.
  const requestClose = () => {
    const wouldLoseWork = step === STEP.EVENTS && hasProgress(members);
    if (wouldLoseWork) update({ confirmingClose: true });
    else closeNow();
  };

  const confirmClose = async (save) => {
    update({ confirmingClose: false });
    if (save) {
      const savedMembers = await saveGuests();
      await saveDraftRsvps(savedMembers, submittedBy, isDraft);
    }
    closeNow();
  };

  const addGuest = () => {
    if (members.length < MAX_UNLISTED_PARTY) {
      update({ members: [...members, newMember()] });
    }
  };

  const setEvent = (index, eventKey, answer) =>
    updateMember(index, (member) => ({
      ...member,
      events: { ...member.events, [eventKey]: answer },
    }));

  return {
    ...state,
    hasDeclinedAll: hasDeclinedAll(members),
    canAddGuest: members.length < MAX_UNLISTED_PARTY,

    show: () => update({ open: true }),
    setStep: (nextStep) => update({ step: nextStep, error: "" }),
    resumeDraft: () => update({ isDraft: false, step: STEP.EVENTS }),

    setFirstName: (value) => update({ firstName: value }),
    setLastName: (value) => update({ lastName: value }),
    setName: (index, name) =>
      updateMember(index, (member) => ({ ...member, name })),
    setDietary: (index, dietary) =>
      updateMember(index, (member) => ({ ...member, dietary })),
    setEvent,
    addGuest,

    lookup,
    decline,
    submit,

    requestClose,
    closeNow,
    cancelClose: () => update({ confirmingClose: false }),
    confirmClose,
  };
}
