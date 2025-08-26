import { doc, getDoc, setDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase.config';

export interface WeeklyScheduleData {
  userId: string;
  days: Record<string,string[]>; // mon..sun -> workoutIds
  createdAt: Date;
  updatedAt: Date;
}

const COL = 'weeklySchedule';

export class WeeklyScheduleService {
  static async get(user: User): Promise<Record<string,string[]>> {
    const id = user.uid;
    const ref = doc(db, COL, id);
    const snap = await getDoc(ref);
    if(!snap.exists()) return { mon:[], tue:[], wed:[], thu:[], fri:[], sat:[], sun:[] };
    const d = snap.data();
    return d.days || { mon:[], tue:[], wed:[], thu:[], fri:[], sat:[], sun:[] };
  }
  static async setDay(user: User, day: string, workoutIds: string[]) {
    const id = user.uid;
    const ref = doc(db, COL, id);
    const snap = await getDoc(ref);
    const now = new Date();
    if(snap.exists()) {
      const data = snap.data();
      const days = { ...(data.days||{}), [day]: workoutIds };
      await setDoc(ref, { userId: user.uid, days, createdAt: data.createdAt || now, updatedAt: now });
    } else {
      await setDoc(ref, { userId: user.uid, days: { mon:[], tue:[], wed:[], thu:[], fri:[], sat:[], sun:[], [day]: workoutIds }, createdAt: now, updatedAt: now });
    }
  }
  static async setAll(user: User, days: Record<string,string[]>) {
    const id = user.uid; const ref = doc(db, COL, id); const now = new Date();
    await setDoc(ref, { userId: user.uid, days: { mon:[], tue:[], wed:[], thu:[], fri:[], sat:[], sun:[], ...days }, createdAt: now, updatedAt: now });
  }
}
