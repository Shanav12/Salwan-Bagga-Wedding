import {
  query,
  collection,
  where,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase_config";

export async function generateGuestId(firstName, lastName, parentGuestId = "") {
  const slug = `${firstName.trim().toLowerCase()}${lastName.trim().toLowerCase()}`;
  const seed = `wedding2026_${slug}_${parentGuestId}`;
  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(seed),
  );
  const suffix = String(new DataView(buffer).getUint32(0) % 1e8).padStart(
    8,
    "0",
  );
  return `${slug}-${suffix}`;
}

const SHEETS_URL =
  "https://script.google.com/macros/s/AKfycbx6sbw27JRuqMk481UxFLnNEGG1ltgTVUSZmSIsUbGrTQgOeH1gtAQKIju8sdWEe52lnw/exec";

export async function lookupGuest(firstName, lastName) {
  const fn = firstName.trim().toLowerCase();
  const ln = lastName.trim().toLowerCase();

  const attempts = [
    [where("firstName", "==", fn), where("lastName", "==", ln)],
    [where("firstName", "==", fn), where("lastName", "==", "")],
    [where("firstName", "==", ""), where("lastName", "==", ln)],
  ];

  for (const conditions of attempts) {
    const snap = await getDocs(query(collection(db, "guests"), ...conditions));
    if (!snap.empty) return snap;
  }

  return null;
}

export async function lookupExistingRsvps(memberGuestIds) {
  const results = await Promise.all(
    memberGuestIds.map(async (guestId) => {
      if (!guestId) return null;
      const snap = await getDoc(doc(db, "rsvps", guestId));
      if (!snap.exists()) return null;
      return [guestId, snap.data()];
    }),
  );
  return Object.fromEntries(results.filter(Boolean));
}

export async function saveRsvps(memberRsvps, isDraft = false) {
  await Promise.all(
    memberRsvps.map(async (rsvp) => {
      const data = { ...rsvp, isDraft, submittedAt: serverTimestamp() };
      await setDoc(doc(db, "rsvps", rsvp.guestId), data);
    }),
  );
}

export async function updateGuestPartyMembers(
  guestDocId,
  partyMemberIdsArray,
  guestCount,
) {
  await updateDoc(doc(db, "guests", guestDocId), {
    partyMemberIds: partyMemberIdsArray,
    ...(guestCount ? { guestCount } : {}),
  });
}

export async function createGuest(firstName, lastName) {
  const fn = firstName.trim().toLowerCase();
  const ln = lastName.trim().toLowerCase();
  const guestId = await generateGuestId(fn, ln, "");
  await setDoc(doc(db, "guests", guestId), {
    firstName: fn,
    lastName: ln,
    guestCount: 1,
    partyMemberIds: [],
    guestId,
    parentGuestId: "",
  });
  return guestId;
}

export async function updateGuestMemberName(guestId, firstName, lastName) {
  await updateDoc(doc(db, "guests", guestId), {
    firstName: firstName.trim().toLowerCase(),
    lastName: lastName.trim().toLowerCase(),
  });
}

export async function lookupNamesByGuestIds(guestIds) {
  const results = await Promise.all(
    guestIds.map(async (guestId) => {
      if (!guestId) return null;
      const snap = await getDocs(
        query(collection(db, "guests"), where("guestId", "==", guestId)),
      );
      if (snap.empty) return null;
      const { firstName, lastName } = snap.docs[0].data();
      return [guestId, `${firstName} ${lastName}`.trim()];
    }),
  );
  return Object.fromEntries(results.filter(Boolean));
}

export async function upsertGuestForMember(
  firstName,
  lastName,
  guestCount,
  parentGuestId,
) {
  const fn = firstName.trim().toLowerCase();
  const ln = lastName.trim().toLowerCase();
  const snap = await getDocs(
    query(
      collection(db, "guests"),
      where("firstName", "==", fn),
      where("lastName", "==", ln),
      where("parentGuestId", "==", parentGuestId),
    ),
  );
  if (!snap.empty) {
    return snap.docs[0].data().guestId ?? null;
  }
  const newGuestId = await generateGuestId(fn, ln, parentGuestId);
  await setDoc(doc(db, "guests", newGuestId), {
    firstName: fn,
    lastName: ln,
    guestCount,
    partyMemberIds: [],
    guestId: newGuestId,
    parentGuestId,
  });
  return newGuestId;
}

export function notifyGoogleSheets(payload) {
  fetch(SHEETS_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(payload),
  });
}
