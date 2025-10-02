import { redis } from '../redis.js';
import { RoomStatus, Locale } from '@prisma/client';

export interface RoomState {
  id: string;
  code: string;
  status: RoomStatus;
  locale: Locale;
  members: Array<{
    id: string;
    name: string;
    role: string;
    teamId?: string;
    socketId?: string;
  }>;
  teams: Array<{
    id: string;
    name: string;
    score: number;
    color?: string;
  }>;
  lastUpdated: number;
}

export async function setRoomState(roomId: string, state: RoomState): Promise<void> {
  const key = `room:${roomId}`;
  await redis.setex(key, 3600, JSON.stringify(state)); // TTL 1 hour
}

export async function getRoomState(roomId: string): Promise<RoomState | null> {
  const key = `room:${roomId}`;
  const data = await redis.get(key);
  if (!data) return null;
  return JSON.parse(data) as RoomState;
}

export async function updateRoomMember(roomId: string, member: RoomState['members'][0]): Promise<void> {
  const state = await getRoomState(roomId);
  if (!state) return;
  
  const memberIndex = state.members.findIndex(m => m.id === member.id);
  if (memberIndex >= 0) {
    state.members[memberIndex] = member;
  } else {
    state.members.push(member);
  }
  
  state.lastUpdated = Date.now();
  await setRoomState(roomId, state);
}

export async function removeRoomMember(roomId: string, memberId: string): Promise<void> {
  const state = await getRoomState(roomId);
  if (!state) return;
  
  state.members = state.members.filter(m => m.id !== memberId);
  state.lastUpdated = Date.now();
  await setRoomState(roomId, state);
}

export async function updateRoomTeams(roomId: string, teams: RoomState['teams']): Promise<void> {
  const state = await getRoomState(roomId);
  if (!state) return;
  
  state.teams = teams;
  state.lastUpdated = Date.now();
  await setRoomState(roomId, state);
}

export async function updateRoomStatus(roomId: string, status: RoomStatus): Promise<void> {
  const state = await getRoomState(roomId);
  if (!state) return;
  
  state.status = status;
  state.lastUpdated = Date.now();
  await setRoomState(roomId, state);
}
