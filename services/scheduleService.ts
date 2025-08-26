import { collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { db } from '../firebase.config';
import { User } from 'firebase/auth';

export interface ScheduledDay {
  date: string; // YYYY-MM-DD
  workoutIds: string[];
  updatedAt: Date;
  createdAt: Date;
}

const colName = 'workoutSchedule';

export class ScheduleService {
  static async setDay(user: User, date: string, workoutIds: string[]) {
    const id = `${user.uid}_${date}`;
    const ref = doc(db, colName, id);
    const snap = await getDoc(ref);
    const now = new Date();
    if (snap.exists()) {
      await updateDoc(ref, { workoutIds, updatedAt: now });
    } else {
      await setDoc(ref, { userId: user.uid, date, workoutIds, createdAt: now, updatedAt: now });
    }
  }
  static async bulkSet(user: User, entries: { date: string; workoutIds: string[] }[]) {
    for (const e of entries) await this.setDay(user, e.date, e.workoutIds);
  }
  static async getRange(user: User, start: string, end: string): Promise<ScheduledDay[]> {
    const qy = query(collection(db, colName), where('userId', '==', user.uid));
    const snap = await getDocs(qy);
    const out: ScheduledDay[] = [];
    snap.forEach(s => {
      const d = s.data();
      if (!d.date) return;
      if (d.date >= start && d.date <= end) out.push({ date: d.date, workoutIds: d.workoutIds || [], createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt), updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(d.updatedAt) });
    });
    return out.sort((a,b)=> a.date.localeCompare(b.date));
  }
  static async getAll(user: User) {
    const qy = query(collection(db, colName), where('userId', '==', user.uid));
    const snap = await getDocs(qy);
    const out: ScheduledDay[] = [];
    snap.forEach(s => { const d = s.data(); out.push({ date: d.date, workoutIds: d.workoutIds || [], createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt), updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(d.updatedAt) }); });
    return out;
  }
}
