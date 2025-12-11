// src/store/trafficStore.ts
import { create } from "zustand";

// 게이트웨이가 보내는 신호 데이터 형태
export interface SignalData {
  msg_type: "SIGNAL";
  lat: number;
  lon: number;
  color: "RED" | "YELLOW" | "GREEN";
  remain: number;
  direction: number;
}

// (필요하면 나중에 EVENT도 쓰려고 남겨둠)
export interface EventData {
  msg_type: "EVENT";
  id: string;             // 화면에서 쓸 ID (string)
  lat: number;
  lon: number;
  code: number;           // 이벤트 코드
  event_id?: number;      // 패킷 안의 원래 이벤트 ID
  severity?: number;      // 중요도 (없으면 undefined)
  distance?: number;
  direction?: number;
  range?: number;
  description?: string;
  createdAt: number;      // 수신 시간(밀리초)
}

interface TrafficState {
  latestSignal: SignalData | null;
  events: EventData[];

  updateSignal: (data: SignalData) => void;
  addEvent: (data: EventData) => void;
}

export const useTrafficStore = create<TrafficState>((set) => ({
  latestSignal: null,
  events: [],

  updateSignal: (data) => set({ latestSignal: data }),

  addEvent: (data) =>
    set((state) => ({
      events: [data, ...state.events],
    })),
}));
