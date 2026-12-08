import {
  Timestamp,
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
  writeBatch,
} from 'firebase/firestore';
import {questionCount} from '../data/catalog';
import {normalizeGradeLevel} from '../data/gradeLevels';
import {db} from '../firebase';
import {
  computeNameClaimId,
  mapFirebaseAuthError,
  sanitizeProgressForFirestore,
} from './cloudAccounts';
import type {CloudAuthResult} from './cloudAccounts';
import type {
  AdminUserDetail,
  ClassInvite,
  ClassTest,
  ClassTestQuestionRef,
  ClassTestSubmission,
  Classroom,
  GradeLevel,
  LearningProgress,
  TopicReference,
  UserRole,
} from '../types/math';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as {toDate: () => Date}).toDate === 'function'
  ) {
    try {
      return (value as {toDate: () => Date}).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof value === 'string' && value.length > 0) return value;
  return new Date().toISOString();
}

export function calculateGermanGrade(scorePercent: number): number {
  const pct = Math.max(0, Math.min(100, Math.round(scorePercent)));
  if (pct >= 92) return 1;
  if (pct >= 80) return 2;
  if (pct >= 65) return 3;
  if (pct >= 50) return 4;
  if (pct >= 30) return 5;
  return 6;
}

export const GRADE_LABELS: Record<number, string> = {
  1: 'Sehr gut',
  2: 'Gut',
  3: 'Befriedigend',
  4: 'Ausreichend',
  5: 'Mangelhaft',
  6: 'Ungenügend',
};

export function buildClassTestQuestions(
  topics: TopicReference[],
  requestedCount: number,
): ClassTestQuestionRef[] {
  const target = Math.max(1, Math.min(30, Math.trunc(requestedCount)));
  const buckets: ClassTestQuestionRef[][] = topics.map((t) => {
    const total = Math.min(200, Math.max(0, questionCount(t.category, t.item)));
    const indices = Array.from({length: total}, (_, i) => i);
    // Fisher-Yates shuffle inside each topic bucket
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices.map((questionIndex) => ({
      category: t.category,
      item: t.item,
      questionIndex,
    }));
  });

  const picked: ClassTestQuestionRef[] = [];
  let cursor = 0;
  let guard = 0;
  while (picked.length < target && guard < 1000) {
    guard++;
    const nonEmpty = buckets.filter((b) => b.length > 0);
    if (nonEmpty.length === 0) break;
    const bucket = nonEmpty[cursor % nonEmpty.length];
    const next = bucket.shift();
    if (next) picked.push(next);
    cursor++;
  }
  return picked;
}

function rawToClassroom(raw: Record<string, unknown>, id: string): Classroom {
  return {
    id: typeof raw.id === 'string' ? raw.id : id,
    name: typeof raw.name === 'string' ? raw.name : 'Unbenannte Klasse',
    description: typeof raw.description === 'string' ? raw.description : '',
    notice: typeof raw.notice === 'string' ? raw.notice : '',
    gradeLevel: normalizeGradeLevel(raw.gradeLevel),
    teacherUid: typeof raw.teacherUid === 'string' ? raw.teacherUid : '',
    teacherName: typeof raw.teacherName === 'string' ? raw.teacherName : 'Lehrkraft',
    memberUids: Array.isArray(raw.memberUids)
      ? raw.memberUids.filter((u): u is string => typeof u === 'string')
      : [],
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

function rawToInvite(raw: Record<string, unknown>, id: string): ClassInvite {
  const status =
    raw.status === 'accepted' || raw.status === 'declined' ? raw.status : 'pending';
  return {
    id: typeof raw.id === 'string' ? raw.id : id,
    classId: typeof raw.classId === 'string' ? raw.classId : '',
    className: typeof raw.className === 'string' ? raw.className : '',
    teacherUid: typeof raw.teacherUid === 'string' ? raw.teacherUid : '',
    teacherName: typeof raw.teacherName === 'string' ? raw.teacherName : '',
    studentUid: typeof raw.studentUid === 'string' ? raw.studentUid : '',
    studentUsername: typeof raw.studentUsername === 'string' ? raw.studentUsername : '',
    studentDisplayName:
      typeof raw.studentDisplayName === 'string' ? raw.studentDisplayName : '',
    status,
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

function rawToClassTest(raw: Record<string, unknown>, id: string): ClassTest {
  const topics: TopicReference[] = Array.isArray(raw.topics)
    ? raw.topics
        .filter(
          (t): t is TopicReference =>
            Boolean(t) &&
            typeof (t as TopicReference).category === 'string' &&
            typeof (t as TopicReference).item === 'string',
        )
        .map((t) => ({category: t.category, item: t.item}))
    : [];
  const questions: ClassTestQuestionRef[] = Array.isArray(raw.questions)
    ? raw.questions
        .filter(
          (q): q is ClassTestQuestionRef =>
            Boolean(q) &&
            typeof (q as ClassTestQuestionRef).category === 'string' &&
            typeof (q as ClassTestQuestionRef).item === 'string' &&
            typeof (q as ClassTestQuestionRef).questionIndex === 'number',
        )
        .map((q) => ({
          category: q.category,
          item: q.item,
          questionIndex: Math.trunc(q.questionIndex),
        }))
    : [];
  return {
    id: typeof raw.id === 'string' ? raw.id : id,
    classId: typeof raw.classId === 'string' ? raw.classId : '',
    className: typeof raw.className === 'string' ? raw.className : '',
    teacherUid: typeof raw.teacherUid === 'string' ? raw.teacherUid : '',
    teacherName: typeof raw.teacherName === 'string' ? raw.teacherName : '',
    title: typeof raw.title === 'string' ? raw.title : 'Klassentest',
    description: typeof raw.description === 'string' ? raw.description : '',
    topics,
    questions,
    timeLimitMinutes:
      typeof raw.timeLimitMinutes === 'number' && Number.isFinite(raw.timeLimitMinutes)
        ? Math.max(0, Math.min(120, Math.trunc(raw.timeLimitMinutes)))
        : 0,
    status: raw.status === 'closed' ? 'closed' : 'open',
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

function rawToSubmission(raw: Record<string, unknown>, id: string): ClassTestSubmission {
  return {
    studentUid: typeof raw.studentUid === 'string' ? raw.studentUid : id,
    studentUsername: typeof raw.studentUsername === 'string' ? raw.studentUsername : '',
    studentDisplayName:
      typeof raw.studentDisplayName === 'string' ? raw.studentDisplayName : '',
    answers: Array.isArray(raw.answers)
      ? raw.answers.map((a) => (typeof a === 'number' ? Math.trunc(a) : -1))
      : [],
    correctCount: typeof raw.correctCount === 'number' ? Math.trunc(raw.correctCount) : 0,
    totalCount: typeof raw.totalCount === 'number' ? Math.trunc(raw.totalCount) : 1,
    scorePercent: typeof raw.scorePercent === 'number' ? Math.trunc(raw.scorePercent) : 0,
    grade: typeof raw.grade === 'number' ? Math.trunc(raw.grade) : 6,
    durationSeconds:
      typeof raw.durationSeconds === 'number' ? Math.trunc(raw.durationSeconds) : 0,
    submittedAt: tsToIso(raw.submittedAt),
  };
}

function rawToMemberDetail(raw: Record<string, unknown>, uid: string): AdminUserDetail {
  const progress = sanitizeProgressForFirestore(raw.progress as Partial<LearningProgress>);
  const role: UserRole =
    raw.role === 'admin' || raw.role === 'lehrer' || raw.role === 'schueler'
      ? raw.role
      : 'schueler';
  return {
    id: typeof raw.uid === 'string' ? raw.uid : uid,
    username: typeof raw.username === 'string' ? raw.username : uid,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Unbekannt',
    role,
    gradeLevel: normalizeGradeLevel(raw.gradeLevel),
    createdAt: tsToIso(raw.createdAt),
    solved: progress.solved,
    points: progress.points,
    weeklyGoal: progress.weeklyGoal,
    streakDays: progress.streakDays,
    activeDatesCount: progress.activeDates.length,
    bookmarksCount: progress.bookmarks.length,
    mistakesCount: progress.mistakeLog.length,
    ...(progress.lastTopic ? {lastTopic: progress.lastTopic} : {}),
    topicProgress: progress.topicProgress,
    mistakeLog: progress.mistakeLog,
  };
}

// === TEACHER CLASSROOM MANAGEMENT ===

export async function cloudListTeacherClasses(
  teacherUid: string,
  includeAllAsAdmin = false,
): Promise<CloudAuthResult<{classes: Classroom[]}>> {
  try {
    if (includeAllAsAdmin) {
      const snap = await getDocs(query(collection(db, 'classes'), limit(150)));
      const classes = snap.docs
        .map((d) => rawToClassroom(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return {ok: true, classes};
    }

    const [ownedSnap, joinedSnap] = await Promise.all([
      getDocs(query(collection(db, 'classes'), where('teacherUid', '==', teacherUid), limit(80))),
      getDocs(
        query(
          collection(db, 'classes'),
          where('memberUids', 'array-contains', teacherUid),
          limit(80),
        ),
      ),
    ]);
    const byId = new Map<string, Classroom>();
    for (const d of ownedSnap.docs) {
      const cls = rawToClassroom(d.data() as Record<string, unknown>, d.id);
      byId.set(cls.id, cls);
    }
    for (const d of joinedSnap.docs) {
      const cls = rawToClassroom(d.data() as Record<string, unknown>, d.id);
      byId.set(cls.id, cls);
    }
    const classes = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return {ok: true, classes};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudCreateClassroom(payload: {
  teacherUid: string;
  teacherName: string;
  name: string;
  description?: string;
  gradeLevel?: GradeLevel | null;
}): Promise<CloudAuthResult<{classroom: Classroom}>> {
  const cleanName = payload.name.trim().slice(0, 60);
  const cleanDesc = (payload.description || '').trim().slice(0, 200);
  const cleanTeacherName = payload.teacherName.trim().slice(0, 40) || 'Lehrkraft';
  const normalizedGrade = normalizeGradeLevel(payload.gradeLevel);
  if (!cleanName) {
    return {ok: false, error: 'Bitte gib einen Klassennamen ein (z. B. Klasse 7a).'};
  }
  try {
    const ref = doc(collection(db, 'classes'));
    const nowIso = new Date().toISOString();
    await setDoc(ref, {
      id: ref.id,
      name: cleanName,
      description: cleanDesc,
      notice: '',
      ...(normalizedGrade !== null ? {gradeLevel: normalizedGrade} : {}),
      teacherUid: payload.teacherUid,
      teacherName: cleanTeacherName,
      memberUids: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      classroom: {
        id: ref.id,
        name: cleanName,
        description: cleanDesc,
        notice: '',
        gradeLevel: normalizedGrade,
        teacherUid: payload.teacherUid,
        teacherName: cleanTeacherName,
        memberUids: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudUpdateClassroom(
  classId: string,
  patch: {
    name?: string;
    description?: string;
    notice?: string;
    gradeLevel?: GradeLevel | null;
    memberUids?: string[];
  },
): Promise<CloudAuthResult<{classroom: Classroom}>> {
  try {
    const ref = doc(db, 'classes', classId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {ok: false, error: 'Klasse wurde nicht gefunden.'};
    }
    const current = rawToClassroom(snap.data() as Record<string, unknown>, snap.id);
    const nextName = (patch.name !== undefined ? patch.name : current.name).trim().slice(0, 60);
    if (!nextName) {
      return {ok: false, error: 'Der Klassenname darf nicht leer sein.'};
    }
    const nextDesc = (patch.description !== undefined ? patch.description : current.description)
      .trim()
      .slice(0, 200);
    const nextNotice = (patch.notice !== undefined ? patch.notice : current.notice)
      .trim()
      .slice(0, 280);
    const hasGradeUpdate = Object.prototype.hasOwnProperty.call(patch, 'gradeLevel');
    const nextGrade = hasGradeUpdate
      ? normalizeGradeLevel(patch.gradeLevel)
      : normalizeGradeLevel(current.gradeLevel);
    const nextMembers = patch.memberUids
      ? Array.from(new Set(patch.memberUids)).slice(0, 80)
      : current.memberUids;

    await updateDoc(ref, {
      name: nextName,
      description: nextDesc,
      notice: nextNotice,
      ...(hasGradeUpdate ? {gradeLevel: nextGrade} : {}),
      memberUids: nextMembers,
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      classroom: {
        ...current,
        name: nextName,
        description: nextDesc,
        notice: nextNotice,
        gradeLevel: nextGrade,
        memberUids: nextMembers,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudDeleteClassroom(
  classroom: Classroom,
  actorUid?: string,
): Promise<CloudAuthResult> {
  try {
    const batch = writeBatch(db);
    // Delete invites belonging to this class (primary teacher uses teacherUid index; co-teacher/admin queries classId)
    const invQ =
      actorUid && classroom.teacherUid === actorUid
        ? query(
            collection(db, 'classInvites'),
            where('teacherUid', '==', classroom.teacherUid),
            limit(300),
          )
        : query(
            collection(db, 'classInvites'),
            where('classId', '==', classroom.id),
            limit(200),
          );
    try {
      const invSnap = await getDocs(invQ);
      for (const d of invSnap.docs) {
        if ((d.data() as Record<string, unknown>).classId === classroom.id) {
          batch.delete(d.ref);
        }
      }
    } catch {
      // Proceed with class & test deletion even if invite list query is denied or empty
    }

    // Delete tests & their submissions inside this class
    const testsSnap = await getDocs(
      query(collection(db, 'classes', classroom.id, 'tests'), limit(100)),
    );
    for (const testDoc of testsSnap.docs) {
      const subSnap = await getDocs(
        query(
          collection(db, 'classes', classroom.id, 'tests', testDoc.id, 'submissions'),
          limit(100),
        ),
      );
      for (const s of subSnap.docs) {
        batch.delete(s.ref);
      }
      batch.delete(testDoc.ref);
    }

    batch.delete(doc(db, 'classes', classroom.id));
    await batch.commit();
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudLoadClassMembers(
  memberUids: string[],
): Promise<CloudAuthResult<{members: AdminUserDetail[]}>> {
  if (memberUids.length === 0) return {ok: true, members: []};
  try {
    const unique = Array.from(new Set(memberUids)).slice(0, 80);
    const results: AdminUserDetail[] = [];
    for (let i = 0; i < unique.length; i += 20) {
      const chunk = unique.slice(i, i + 20);
      const snaps = await Promise.all(chunk.map((uid) => getDoc(doc(db, 'users', uid))));
      for (const snap of snaps) {
        if (snap.exists()) {
          results.push(rawToMemberDetail(snap.data() as Record<string, unknown>, snap.id));
        }
      }
    }
    results.sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'));
    return {ok: true, members: results};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

// === INVITATIONS (TEACHER & STUDENT) ===

export async function cloudLookupUserByName(
  nameOrUsername: string,
): Promise<CloudAuthResult<{account: AdminUserDetail}>> {
  const cleaned = nameOrUsername.trim().replace(/^@+/, '').trim();
  if (!cleaned) {
    return {ok: false, error: 'Bitte gib einen Benutzernamen oder Anzeigenamen ein.'};
  }
  try {
    const claimId = await computeNameClaimId(cleaned.toLowerCase());
    const claimSnap = await getDoc(doc(db, 'nameClaims', claimId));
    if (!claimSnap.exists()) {
      return {
        ok: false,
        error: `Kein Konto mit dem Benutzer- oder Anzeigenamen „${cleaned}“ gefunden. Prüfe bitte die genaue Schreibweise.`,
      };
    }
    const ownerId = String((claimSnap.data() as Record<string, unknown>).ownerId || '');
    if (!ownerId) {
      return {ok: false, error: `Kein aktives Konto für „${cleaned}“ gefunden.`};
    }
    const userSnap = await getDoc(doc(db, 'users', ownerId));
    if (!userSnap.exists()) {
      return {ok: false, error: `Das Konto „${cleaned}“ existiert nicht mehr.`};
    }
    return {
      ok: true,
      account: rawToMemberDetail(userSnap.data() as Record<string, unknown>, userSnap.id),
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudListClassInvitesForTeacher(
  teacherUid: string,
  includeAllAsAdmin = false,
  coTeacherClassIds: string[] = [],
): Promise<CloudAuthResult<{invites: ClassInvite[]}>> {
  try {
    if (includeAllAsAdmin) {
      const snap = await getDocs(query(collection(db, 'classInvites'), limit(300)));
      const invites = snap.docs
        .map((d) => rawToInvite(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return {ok: true, invites};
    }

    const uniqueCoIds = Array.from(new Set(coTeacherClassIds.filter(Boolean))).slice(0, 40);
    const [ownSnap, ...coSnaps] = await Promise.all([
      getDocs(
        query(collection(db, 'classInvites'), where('teacherUid', '==', teacherUid), limit(250)),
      ),
      ...uniqueCoIds.map((cid) =>
        getDocs(
          query(collection(db, 'classInvites'), where('classId', '==', cid), limit(150)),
        ).catch(() => null),
      ),
    ]);

    const byId = new Map<string, ClassInvite>();
    for (const d of ownSnap.docs) {
      const inv = rawToInvite(d.data() as Record<string, unknown>, d.id);
      byId.set(inv.id, inv);
    }
    for (const snap of coSnaps) {
      if (!snap) continue;
      for (const d of snap.docs) {
        const inv = rawToInvite(d.data() as Record<string, unknown>, d.id);
        byId.set(inv.id, inv);
      }
    }

    const invites = Array.from(byId.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
    return {ok: true, invites};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudInviteStudentByAccount(
  classroom: Classroom,
  student: Pick<AdminUserDetail, 'id' | 'username' | 'displayName'>,
  inviterName?: string,
): Promise<CloudAuthResult<{invite: ClassInvite}>> {
  if (student.id === classroom.teacherUid) {
    return {ok: false, error: 'Diese Person ist bereits die Haupt-Lehrkraft dieser Klasse.'};
  }
  if (classroom.memberUids.includes(student.id)) {
    return {
      ok: false,
      error: `${student.displayName} (@${student.username}) ist bereits in „${classroom.name}“.`,
    };
  }
  if (classroom.memberUids.length >= 80) {
    return {ok: false, error: 'Die maximale Klassengröße (80 Mitglieder) ist erreicht.'};
  }

  const senderName = (inviterName || classroom.teacherName).trim().slice(0, 40) || 'Lehrkraft';
  const inviteId = `${classroom.id}_${student.id}`;
  const inviteRef = doc(db, 'classInvites', inviteId);
  try {
    const existingSnap = await getDoc(inviteRef);
    const nowIso = new Date().toISOString();
    if (existingSnap.exists()) {
      const existing = rawToInvite(existingSnap.data() as Record<string, unknown>, inviteId);
      if (existing.status === 'pending') {
        return {
          ok: false,
          error: `${student.displayName} (@${student.username}) hat bereits eine offene Einladung für „${classroom.name}“.`,
        };
      }
      await updateDoc(inviteRef, {
        status: 'pending',
        className: classroom.name.slice(0, 60),
        teacherName: senderName,
        studentUsername: student.username.slice(0, 24),
        studentDisplayName: student.displayName.slice(0, 32),
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        invite: {
          ...existing,
          status: 'pending',
          className: classroom.name,
          teacherName: senderName,
          studentUsername: student.username,
          studentDisplayName: student.displayName,
          updatedAt: nowIso,
        },
      };
    }

    await setDoc(inviteRef, {
      id: inviteId,
      classId: classroom.id,
      className: classroom.name.slice(0, 60),
      teacherUid: classroom.teacherUid,
      teacherName: senderName,
      studentUid: student.id,
      studentUsername: student.username.slice(0, 24),
      studentDisplayName: student.displayName.slice(0, 32),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      invite: {
        id: inviteId,
        classId: classroom.id,
        className: classroom.name,
        teacherUid: classroom.teacherUid,
        teacherName: senderName,
        studentUid: student.id,
        studentUsername: student.username,
        studentDisplayName: student.displayName,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudInviteStudentToClass(
  classroom: Classroom,
  nameOrUsername: string,
  inviterName?: string,
): Promise<CloudAuthResult<{invite: ClassInvite}>> {
  const lookup = await cloudLookupUserByName(nameOrUsername);
  if (!lookup.ok) return lookup;
  return cloudInviteStudentByAccount(classroom, lookup.account, inviterName);
}

export async function cloudAddStudentsToClass(
  classroom: Classroom,
  studentUids: string[],
): Promise<CloudAuthResult<{classroom: Classroom}>> {
  const uniqueAdd = studentUids.filter((id) => id && !classroom.memberUids.includes(id));
  if (uniqueAdd.length === 0) return {ok: true, classroom};
  const merged = Array.from(new Set([...classroom.memberUids, ...uniqueAdd]));
  if (merged.length > 80) {
    return {
      ok: false,
      error: 'Die maximale Klassengröße (80 Lernende) würde überschritten.',
    };
  }
  return cloudUpdateClassroom(classroom.id, {memberUids: merged});
}

export async function cloudCancelClassInvite(inviteId: string): Promise<CloudAuthResult> {
  try {
    await deleteDoc(doc(db, 'classInvites', inviteId));
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudRemoveStudentFromClass(
  classroom: Classroom,
  studentUid: string,
): Promise<CloudAuthResult<{classroom: Classroom}>> {
  const nextMembers = classroom.memberUids.filter((id) => id !== studentUid);
  return cloudUpdateClassroom(classroom.id, {memberUids: nextMembers});
}

// === STUDENT CLASSROOMS & INVITATIONS ===

export async function cloudListStudentInvites(
  studentUid: string,
): Promise<CloudAuthResult<{invites: ClassInvite[]}>> {
  try {
    const q = query(
      collection(db, 'classInvites'),
      where('studentUid', '==', studentUid),
      limit(60),
    );
    const snap = await getDocs(q);
    const invites = snap.docs
      .map((d) => rawToInvite(d.data() as Record<string, unknown>, d.id))
      .filter((inv) => inv.status === 'pending')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {ok: true, invites};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudListStudentClasses(
  studentUid: string,
): Promise<CloudAuthResult<{classes: Classroom[]}>> {
  try {
    const q = query(
      collection(db, 'classes'),
      where('memberUids', 'array-contains', studentUid),
      limit(40),
    );
    const snap = await getDocs(q);
    const classes = snap.docs
      .map((d) => rawToClassroom(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    return {ok: true, classes};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAcceptClassInvite(
  invite: ClassInvite,
  studentUid: string,
): Promise<CloudAuthResult> {
  try {
    const classRef = doc(db, 'classes', invite.classId);
    const inviteRef = doc(db, 'classInvites', invite.id);
    const classSnap = await getDoc(classRef);
    if (!classSnap.exists()) {
      return {ok: false, error: 'Diese Klasse existiert leider nicht mehr.'};
    }
    const current = rawToClassroom(classSnap.data() as Record<string, unknown>, classSnap.id);
    if (current.memberUids.includes(studentUid)) {
      await updateDoc(inviteRef, {status: 'accepted', updatedAt: serverTimestamp()});
      return {ok: true};
    }
    if (current.memberUids.length >= 80) {
      return {ok: false, error: 'Diese Klasse ist leider bereits voll.'};
    }

    const batch = writeBatch(db);
    batch.update(classRef, {
      memberUids: [...current.memberUids, studentUid],
      updatedAt: serverTimestamp(),
    });
    batch.update(inviteRef, {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudDeclineClassInvite(inviteId: string): Promise<CloudAuthResult> {
  try {
    await updateDoc(doc(db, 'classInvites', inviteId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudLeaveClassroom(
  classroom: Classroom,
  studentUid: string,
): Promise<CloudAuthResult> {
  try {
    const classRef = doc(db, 'classes', classroom.id);
    const snap = await getDoc(classRef);
    if (!snap.exists()) return {ok: true};
    const current = rawToClassroom(snap.data() as Record<string, unknown>, snap.id);
    const next = current.memberUids.filter((u) => u !== studentUid);
    if (next.length === current.memberUids.length) return {ok: true};
    await updateDoc(classRef, {
      memberUids: next,
      updatedAt: serverTimestamp(),
    });
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

// === CLASS TESTS & SUBMISSIONS ===

export async function cloudListClassTests(
  classId: string,
): Promise<CloudAuthResult<{tests: ClassTest[]}>> {
  try {
    const snap = await getDocs(
      query(collection(db, 'classes', classId, 'tests'), limit(100)),
    );
    const tests = snap.docs
      .map((d) => rawToClassTest(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {ok: true, tests};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudCreateClassTest(payload: {
  classroom: Classroom;
  authorName?: string;
  title: string;
  description?: string;
  topics: TopicReference[];
  questionCount: number;
  timeLimitMinutes: number;
}): Promise<CloudAuthResult<{test: ClassTest}>> {
  const cleanTitle = payload.title.trim().slice(0, 80);
  const cleanDesc = (payload.description || '').trim().slice(0, 280);
  const cleanAuthor =
    (payload.authorName || payload.classroom.teacherName).trim().slice(0, 40) || 'Lehrkraft';
  if (!cleanTitle) {
    return {ok: false, error: 'Bitte gib einen Titel für den Klassentest ein.'};
  }
  const cleanTopics = payload.topics.slice(0, 10).map((t) => ({
    category: t.category.trim().slice(0, 80),
    item: t.item.trim().slice(0, 80),
  }));
  if (cleanTopics.length === 0) {
    return {ok: false, error: 'Bitte wähle mindestens ein Thema aus.'};
  }
  const questions = buildClassTestQuestions(cleanTopics, payload.questionCount);
  if (questions.length === 0) {
    return {ok: false, error: 'Für die ausgewählten Themen wurden keine Aufgaben gefunden.'};
  }
  const timeLimit = Math.max(0, Math.min(120, Math.trunc(payload.timeLimitMinutes || 0)));

  try {
    const ref = doc(collection(db, 'classes', payload.classroom.id, 'tests'));
    const nowIso = new Date().toISOString();
    await setDoc(ref, {
      id: ref.id,
      classId: payload.classroom.id,
      className: payload.classroom.name.slice(0, 60),
      teacherUid: payload.classroom.teacherUid,
      teacherName: cleanAuthor,
      title: cleanTitle,
      description: cleanDesc,
      topics: cleanTopics,
      questions,
      timeLimitMinutes: timeLimit,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      test: {
        id: ref.id,
        classId: payload.classroom.id,
        className: payload.classroom.name,
        teacherUid: payload.classroom.teacherUid,
        teacherName: cleanAuthor,
        title: cleanTitle,
        description: cleanDesc,
        topics: cleanTopics,
        questions,
        timeLimitMinutes: timeLimit,
        status: 'open',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudUpdateClassTest(
  classId: string,
  testId: string,
  patch: {title?: string; description?: string; timeLimitMinutes?: number},
): Promise<CloudAuthResult<{title: string; description: string; timeLimitMinutes: number}>> {
  const cleanTitle = (patch.title ?? '').trim().slice(0, 80);
  if (!cleanTitle) {
    return {ok: false, error: 'Der Titel des Klassentests darf nicht leer sein.'};
  }
  const cleanDesc = (patch.description ?? '').trim().slice(0, 280);
  const cleanTime = Math.max(0, Math.min(120, Math.trunc(patch.timeLimitMinutes ?? 0)));
  try {
    await updateDoc(doc(db, 'classes', classId, 'tests', testId), {
      title: cleanTitle,
      description: cleanDesc,
      timeLimitMinutes: cleanTime,
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      title: cleanTitle,
      description: cleanDesc,
      timeLimitMinutes: cleanTime,
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudSetClassTestStatus(
  classId: string,
  testId: string,
  status: 'open' | 'closed',
): Promise<CloudAuthResult> {
  try {
    await updateDoc(doc(db, 'classes', classId, 'tests', testId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudDeleteClassTest(
  classId: string,
  testId: string,
): Promise<CloudAuthResult> {
  try {
    const subSnap = await getDocs(
      query(
        collection(db, 'classes', classId, 'tests', testId, 'submissions'),
        limit(120),
      ),
    );
    const batch = writeBatch(db);
    for (const s of subSnap.docs) {
      batch.delete(s.ref);
    }
    batch.delete(doc(db, 'classes', classId, 'tests', testId));
    await batch.commit();
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudListTestSubmissions(
  classId: string,
  testId: string,
): Promise<CloudAuthResult<{submissions: ClassTestSubmission[]}>> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'classes', classId, 'tests', testId, 'submissions'),
        limit(120),
      ),
    );
    const submissions = snap.docs
      .map((d) => rawToSubmission(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => b.scorePercent - a.scorePercent || a.durationSeconds - b.durationSeconds);
    return {ok: true, submissions};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudDeleteTestSubmission(
  classId: string,
  testId: string,
  studentUid: string,
): Promise<CloudAuthResult> {
  try {
    await deleteDoc(
      doc(db, 'classes', classId, 'tests', testId, 'submissions', studentUid),
    );
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudGetOwnTestSubmission(
  classId: string,
  testId: string,
  studentUid: string,
): Promise<ClassTestSubmission | null> {
  try {
    const snap = await getDoc(
      doc(db, 'classes', classId, 'tests', testId, 'submissions', studentUid),
    );
    if (!snap.exists()) return null;
    return rawToSubmission(snap.data() as Record<string, unknown>, snap.id);
  } catch {
    return null;
  }
}

export async function cloudSubmitClassTest(payload: {
  test: ClassTest;
  studentUid: string;
  studentUsername: string;
  studentDisplayName: string;
  answers: number[];
  correctCount: number;
  durationSeconds: number;
}): Promise<CloudAuthResult<{submission: ClassTestSubmission}>> {
  const totalCount = payload.test.questions.length;
  const cleanAnswers = payload.answers
    .slice(0, totalCount)
    .map((a) => (typeof a === 'number' && Number.isFinite(a) ? Math.max(-1, Math.min(10, Math.trunc(a))) : -1));
  while (cleanAnswers.length < totalCount) cleanAnswers.push(-1);

  const correctCount = Math.max(0, Math.min(totalCount, Math.trunc(payload.correctCount)));
  const scorePercent = Math.round((correctCount / Math.max(1, totalCount)) * 100);
  const grade = calculateGermanGrade(scorePercent);
  const durationSeconds = Math.max(0, Math.min(14400, Math.trunc(payload.durationSeconds)));

  try {
    const ref = doc(
      db,
      'classes',
      payload.test.classId,
      'tests',
      payload.test.id,
      'submissions',
      payload.studentUid,
    );
    const nowIso = new Date().toISOString();
    await setDoc(ref, {
      studentUid: payload.studentUid,
      studentUsername: payload.studentUsername.trim().slice(0, 24),
      studentDisplayName: payload.studentDisplayName.trim().slice(0, 32),
      answers: cleanAnswers,
      correctCount,
      totalCount,
      scorePercent,
      grade,
      durationSeconds,
      submittedAt: serverTimestamp(),
    });
    return {
      ok: true,
      submission: {
        studentUid: payload.studentUid,
        studentUsername: payload.studentUsername,
        studentDisplayName: payload.studentDisplayName,
        answers: cleanAnswers,
        correctCount,
        totalCount,
        scorePercent,
        grade,
        durationSeconds,
        submittedAt: nowIso,
      },
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}
