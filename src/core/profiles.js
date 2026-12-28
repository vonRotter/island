// Couch's profiles, as the island uses them: read from the browser's storage (couch.js). Only the child's own settings
// are ever written back: read-aloud (voice, babble) and "Help me play" (assist.js).

const LIST_KEY = 'couch-party.profiles';

export function listProfiles() {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export const getProfile = (id) => listProfiles().find((p) => p.id === id) || null;

function change(id, patch) {
  const list = listProfiles();
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) return;
  list[i] = { ...list[i], ...patch };
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
}

export const setProfileVoice = (id, voice, babble) => change(id, { voice, babble });
export const setProfileAssist = (id, assist) => change(id, { assist });

/** Where a child's island is saved. */
export const saveKey = (id) => `p.${id}.island`;
