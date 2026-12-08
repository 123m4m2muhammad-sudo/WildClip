import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  CaptionPresetId,
  ClipData,
  FramingMode,
  ProjectData,
  UserProfileData,
} from '../types/aiclip.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserProfileData> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/profile`;

  let profileData: UserProfileData = {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 120),
    email: user.email || undefined,
    photoURL: user.photoURL || undefined,
    defaultCaptionPreset: 'bold-pop',
    defaultFramingMode: 'crop',
    defaultTargetDuration: 30,
  };

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName: profileData.displayName,
        defaultCaptionPreset: profileData.defaultCaptionPreset,
        defaultFramingMode: profileData.defaultFramingMode,
        defaultTargetDuration: profileData.defaultTargetDuration,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (profileData.photoURL) {
        payload.photoURL = profileData.photoURL.slice(0, 500);
      }
      await setDoc(userRef, payload);
    } else {
      const data = snap.data();
      profileData = {
        uid: user.uid,
        displayName: String(data.displayName || profileData.displayName),
        email: user.email || undefined,
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : profileData.photoURL,
        defaultCaptionPreset:
          (data.defaultCaptionPreset as CaptionPresetId) || 'bold-pop',
        defaultFramingMode: (data.defaultFramingMode as FramingMode) || 'crop',
        defaultTargetDuration: Number(data.defaultTargetDuration) || 30,
      };
    }

    if (user.email) {
      const privateRef = doc(db, 'users', user.uid, 'private', 'profile');
      const privSnap = await getDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid: user.uid,
          email: user.email.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      }
    }

    return profileData;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} (${privatePath})`);
  }
}

export async function updateUserPreferencesInCloud(
  uid: string,
  updates: Partial<
    Pick<
      UserProfileData,
      'displayName' | 'defaultCaptionPreset' | 'defaultFramingMode' | 'defaultTargetDuration'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = updates.displayName.trim().slice(0, 120) || 'Creator';
    }
    if (updates.defaultCaptionPreset !== undefined) {
      payload.defaultCaptionPreset = updates.defaultCaptionPreset;
    }
    if (updates.defaultFramingMode !== undefined) {
      payload.defaultFramingMode = updates.defaultFramingMode;
    }
    if (updates.defaultTargetDuration !== undefined) {
      payload.defaultTargetDuration = Math.max(
        15,
        Math.min(90, Math.round(updates.defaultTargetDuration))
      );
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserProjectsFromCloud(uid: string): Promise<ProjectData[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const items: ProjectData[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Untitled Project'),
        sourceType: data.sourceType === 'youtube' ? 'youtube' : 'local',
        sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : undefined,
        durationSec: Number(data.durationSec) || 0,
        width: Number(data.width) || 0,
        height: Number(data.height) || 0,
        fileSizeBytes: Number(data.fileSizeBytes) || 0,
        status: (data.status as ProjectData['status']) || 'completed',
        statusMessage:
          typeof data.statusMessage === 'string' ? data.statusMessage : undefined,
        captionPreset: (data.captionPreset as CaptionPresetId) || 'bold-pop',
        framingMode: (data.framingMode as FramingMode) || 'crop',
        serverJobId:
          typeof data.serverJobId === 'string' ? data.serverJobId : undefined,
        clipCount: Number(data.clipCount) || 0,
        transcriptText:
          typeof data.transcriptText === 'string' ? data.transcriptText : undefined,
        transcriptSegments: Array.isArray(data.transcriptSegments)
          ? data.transcriptSegments
          : [],
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNewProjectToCloud(
  uid: string,
  project: ProjectData
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: project.id,
      ownerId: uid,
      title: project.title.slice(0, 160),
      sourceType: project.sourceType,
      durationSec: Number(project.durationSec) || 0,
      width: Math.round(Number(project.width) || 0),
      height: Math.round(Number(project.height) || 0),
      fileSizeBytes: Math.round(Number(project.fileSizeBytes) || 0),
      status: project.status,
      captionPreset: project.captionPreset,
      framingMode: project.framingMode,
      clipCount: Math.round(Number(project.clipCount) || 0),
      transcriptSegments: (project.transcriptSegments || []).slice(0, 450),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (project.sourceUrl) payload.sourceUrl = project.sourceUrl.slice(0, 500);
    if (project.statusMessage) payload.statusMessage = project.statusMessage.slice(0, 300);
    if (project.serverJobId) payload.serverJobId = project.serverJobId.slice(0, 128);
    if (project.transcriptText) {
      payload.transcriptText = project.transcriptText.slice(0, 120000);
    }
    await setDoc(doc(db, 'projects', project.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectStatusInCloud(
  projectId: string,
  updates: Partial<
    Pick<
      ProjectData,
      | 'status'
      | 'statusMessage'
      | 'durationSec'
      | 'width'
      | 'height'
      | 'clipCount'
      | 'transcriptText'
      | 'transcriptSegments'
      | 'serverJobId'
    >
  >
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.statusMessage !== undefined) {
      payload.statusMessage = updates.statusMessage.slice(0, 300);
    }
    if (updates.durationSec !== undefined) payload.durationSec = updates.durationSec;
    if (updates.width !== undefined) payload.width = Math.round(updates.width);
    if (updates.height !== undefined) payload.height = Math.round(updates.height);
    if (updates.clipCount !== undefined) {
      payload.clipCount = Math.round(updates.clipCount);
    }
    if (updates.transcriptText !== undefined) {
      payload.transcriptText = updates.transcriptText.slice(0, 120000);
    }
    if (updates.transcriptSegments !== undefined) {
      payload.transcriptSegments = updates.transcriptSegments.slice(0, 450);
    }
    if (updates.serverJobId !== undefined) {
      payload.serverJobId = updates.serverJobId.slice(0, 128);
    }
    await updateDoc(doc(db, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveClipToCloud(
  uid: string,
  projectId: string,
  clip: ClipData
): Promise<void> {
  const path = `projects/${projectId}/clips/${clip.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: clip.id,
      projectId,
      ownerId: uid,
      title: clip.title.slice(0, 160),
      hookText: (clip.hookText || '').slice(0, 260),
      category: clip.category,
      rationale: (clip.rationale || '').slice(0, 500),
      startSec: Number(clip.startSec),
      endSec: Math.max(Number(clip.startSec) + 0.5, Number(clip.endSec)),
      framingMode: clip.framingMode,
      captionPreset: clip.captionPreset,
      renderStatus: clip.renderStatus,
      words: (clip.words || []).slice(0, 380),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (clip.downloadUrl) {
      payload.downloadUrl = clip.downloadUrl.slice(0, 500);
    }
    await setDoc(doc(db, 'projects', projectId, 'clips', clip.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadProjectClipsFromCloud(
  uid: string,
  projectId: string
): Promise<ClipData[]> {
  const path = `projects/${projectId}/clips`;
  try {
    const q = query(
      collection(db, 'projects', projectId, 'clips'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          projectId: String(data.projectId || projectId),
          ownerId: String(data.ownerId || uid),
          title: String(data.title || 'Clip'),
          hookText: String(data.hookText || ''),
          category: data.category || 'Interesting',
          rationale: String(data.rationale || ''),
          startSec: Number(data.startSec) || 0,
          endSec: Number(data.endSec) || 10,
          framingMode: (data.framingMode as FramingMode) || 'crop',
          captionPreset: (data.captionPreset as CaptionPresetId) || 'bold-pop',
          renderStatus: data.renderStatus || 'ready',
          downloadUrl:
            typeof data.downloadUrl === 'string' ? data.downloadUrl : undefined,
          words: Array.isArray(data.words) ? data.words : [],
        } as ClipData;
      })
      .sort((a, b) => a.startSec - b.startSec);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateClipInCloud(
  projectId: string,
  clipId: string,
  updates: Partial<
    Pick<
      ClipData,
      | 'title'
      | 'startSec'
      | 'endSec'
      | 'framingMode'
      | 'captionPreset'
      | 'renderStatus'
      | 'downloadUrl'
      | 'words'
    >
  >
): Promise<void> {
  const path = `projects/${projectId}/clips/${clipId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) payload.title = updates.title.slice(0, 160);
    if (updates.startSec !== undefined) payload.startSec = updates.startSec;
    if (updates.endSec !== undefined) payload.endSec = updates.endSec;
    if (updates.framingMode !== undefined) payload.framingMode = updates.framingMode;
    if (updates.captionPreset !== undefined) {
      payload.captionPreset = updates.captionPreset;
    }
    if (updates.renderStatus !== undefined) {
      payload.renderStatus = updates.renderStatus;
    }
    if (updates.downloadUrl !== undefined) {
      payload.downloadUrl = updates.downloadUrl.slice(0, 500);
    }
    if (updates.words !== undefined) payload.words = updates.words.slice(0, 380);
    await updateDoc(doc(db, 'projects', projectId, 'clips', clipId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectFromCloud(
  uid: string,
  projectId: string
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const clipsSnap = await getDocs(
      query(
        collection(db, 'projects', projectId, 'clips'),
        where('ownerId', '==', uid),
        limit(50)
      )
    );
    await Promise.all(
      clipsSnap.docs.map((c) =>
        deleteDoc(doc(db, 'projects', projectId, 'clips', c.id))
      )
    );
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
