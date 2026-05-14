import firebaseAppletConfig from '../firebase-applet-config.json';
export const firebaseConfig = firebaseAppletConfig;

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// --- REST API Shim for Firebase-like operations ---

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

// Mock storage
export const storage = {};
export const ref = (s: any, path: string) => path;
export const uploadBytes = async (path: string, file: File) => {
  console.log('Mock upload:', path, file);
  return { ref: path };
};
export const getDownloadURL = async (path: string) => {
  return `https://mock-storage.com/${path}`;
};

// Shims for Firestore operations
const getApiPath = (collectionName: string) => {
  // Map collection names to our API paths if they differ
  const mapping: Record<string, string> = {
    'payrollRuns': 'payroll-runs',
    'allowanceTypes': 'allowance-types',
    'attendanceRecords': 'attendance-records',
    'attendanceDevices': 'attendance-devices',
    'attendanceShifts': 'attendance-shifts',
    'absenceTypes': 'absence-types',
    'absenceRecords': 'absence-records',
    'missionTypes': 'mission-types',
    'projectTasks': 'project-tasks',
    'adminDepartments': 'admin-departments',
    'leaveRequests': 'leave-requests',
    'payrollResults': 'payroll-results',
    'systemLogs': 'system-logs',
    'users': 'app-users'
  };
  return mapping[collectionName] || collectionName;
};

// Log helper to ensure all actions are persisted in systemLogs
const logAction = async (action: string, entity: string, entityId: string, details: any) => {
  if (entity === 'systemLogs' || entity === 'system-logs') return; // Avoid infinite loop
  
  const userEmail = localStorage.getItem('user_email') || 'system';
  const logEntry = {
    id: Math.random().toString(36).substring(2, 9),
    userId: userEmail,
    userName: userEmail,
    action,
    entity,
    entityId,
    details,
    timestamp: new Date().toISOString()
  };

  try {
    await fetch(`${API_BASE_URL}/system-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logEntry)
    });
  } catch (e) {
    console.error('Failed to log action:', e);
  }
};

export const db = {};
export const collection = (db: any, name: string) => name;
export const doc = (dbOrCol: any, collectionOrId?: string, id?: string) => {
  if (id) {
    return { collection: collectionOrId, id };
  } else if (collectionOrId) {
    // If 2 args, first is db or collection name, second is id or collection name
    // It's ambiguous unless we check if first is 'db' object.
    // Standard firebase: doc(db, 'col', 'id') or doc(collectionRef, 'id') or doc(db, 'col/id')
    // Our shim: collectionRef is just a string.
    return { collection: dbOrCol, id: collectionOrId };
  } else {
    // doc(collectionRef) -> auto-id
    return { collection: dbOrCol, id: Math.random().toString(36).substring(2, 9) };
  }
};

export const getDoc = async (docRef: { collection: string, id: string }) => {
  const path = getApiPath(docRef.collection);
  const response = await fetch(`${API_BASE_URL}/${path}`);
  const data = await response.json();
  const item = data.find((i: any) => i.id === docRef.id);
  return {
    exists: () => !!item,
    data: () => item,
    id: docRef.id
  };
};

export const getDocs = async (queryOrCol: any) => {
  const collectionName = typeof queryOrCol === 'string' ? queryOrCol : (queryOrCol.collection || queryOrCol);
  const path = getApiPath(collectionName);
  const response = await fetch(`${API_BASE_URL}/${path}`);
  const data = await response.json();
  return {
    empty: data.length === 0,
    docs: data.map((item: any) => ({
      id: item.id,
      data: () => item
    }))
  };
};

export const setDoc = async (docRef: { collection: string, id: string }, data: any, options?: { merge?: boolean }) => {
  const path = getApiPath(docRef.collection);
  
  // Log the action attempt (fire and forget)
  logAction(options?.merge ? 'update' : 'set', docRef.collection, docRef.id, data);

  // Try to update first
  const response = await fetch(`${API_BASE_URL}/${path}/${docRef.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, id: docRef.id })
  });
  
  if (!response.ok) {
    if (response.status === 404) {
      // If update fails (not found), try to create
      const createResponse = await fetch(`${API_BASE_URL}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, id: docRef.id })
      });
      
      if (!createResponse.ok) {
        const errorData = await createResponse.json();
        throw new Error(errorData.error || `Failed to create document: ${createResponse.statusText}`);
      }
      return await createResponse.json();
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || `Failed to update document: ${response.statusText}`);
    }
  }
  return await response.json();
};

export const updateDoc = async (docRef: { collection: string, id: string }, data: any) => {
  const path = getApiPath(docRef.collection);
  logAction('update', docRef.collection, docRef.id, data);
  const response = await fetch(`${API_BASE_URL}/${path}/${docRef.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `Failed to update document: ${response.statusText}`);
  }
  return await response.json();
};

export const addDoc = async (collectionName: string, data: any) => {
  const path = getApiPath(collectionName);
  const id = Math.random().toString(36).substring(2, 9);
  logAction('create', collectionName, id, data);
  const response = await fetch(`${API_BASE_URL}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, id })
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `Failed to add document: ${response.statusText}`);
  }
  const newItem = await response.json();
  return { id: newItem.id, ...newItem };
};

export const deleteDoc = async (docRef: { collection: string, id: string }) => {
  const path = getApiPath(docRef.collection);
  logAction('delete', docRef.collection, docRef.id, null);
  const response = await fetch(`${API_BASE_URL}/${path}/${docRef.id}`, {
    method: 'DELETE'
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `Failed to delete document: ${response.statusText}`);
  }
  return await response.json();
};

export const query = (col: any, ...constraints: any[]) => ({ collection: col, constraints });
export const where = (...args: any[]) => ({ type: 'where', args });
export const orderBy = (...args: any[]) => ({ type: 'orderBy', args });
export const limit = (...args: any[]) => ({ type: 'limit', args });
export const startAfter = (...args: any[]) => ({ type: 'startAfter', args });
export const onSnapshot = (ref: any, callback: any, errorCallback?: any) => {
  // This is a dummy for now as real-time is handled by polling in DataContext
  return () => {};
};

export const writeBatch = (dbRef?: any) => {
    let operations: Array<() => Promise<any>> = [];
    return {
        set: (docRef: any, data: any) => {
            operations.push(() => setDoc(docRef, data));
        },
        update: (docRef: any, data: any) => {
            operations.push(() => updateDoc(docRef, data));
        },
        delete: (docRef: any) => {
            operations.push(() => deleteDoc(docRef));
        },
        commit: async () => {
            for (const op of operations) {
                await op();
            }
        }
    };
};
export const arrayUnion = (item: any) => item; // Simplified for shim - backends should handle actual union if needed
export const serverTimestamp = () => new Date().toISOString();

// Auth shim
export const auth = {};
export const googleProvider = {};
export const signInWithPopup = async () => {
    alert('Please use the email login. Firebase Popup is disabled.');
};
export const signOut = async (authRef?: any) => {
    localStorage.removeItem('user_email');
    window.location.reload();
};
export const signInWithEmailAndPassword = async () => {};
export const createUserWithEmailAndPassword = async () => {};

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.error('API Error: ', error, operationType, path);
}
