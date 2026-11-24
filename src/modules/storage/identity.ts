import {
  captureSnapshot,
  parseSnapshot,
  restoreSnapshot,
  type LearningSnapshot,
} from "./backup";
const ownerKey = "english-local-owner-v1";
export function localOwner() {
  return localStorage.getItem(ownerKey) || "guest";
}
export async function switchLocalOwner(
  owner: string,
  incoming?: LearningSnapshot,
  retainCurrent = false,
) {
  const previousOwner = localOwner();
  const current = captureSnapshot();
  localStorage.setItem(
    `english-profile-cache:${previousOwner}`,
    JSON.stringify(current),
  );
  const stored = parseSnapshot(
    JSON.parse(
      localStorage.getItem(`english-profile-cache:${owner}`) ?? "null",
    ),
  );
  const next = retainCurrent ? current : (incoming ?? stored ?? {});
  try {
    await restoreSnapshot(next, owner, undefined, undefined, incoming === undefined && !retainCurrent);
  } catch (error) {
    await restoreSnapshot(current, previousOwner, undefined, undefined, true);
    localStorage.setItem(ownerKey, previousOwner);
    throw error;
  }
}
