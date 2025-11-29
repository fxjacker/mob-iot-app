// src/store/useTrafficStore.ts
import { create } from "zustand";
import type { MobIotEventPacket } from "../ble/mobIotBle";
import { formatEventMessage } from "../ble/mobIotBle";

export type EventType = "사고" | "공사" | "행사" | "정체" | "장애물" | string;

// ✅ [수정] timestamp -> createdAt으로 이름 통일
export interface TrafficReport {
  id: string;
  type: string;
  severity: string;
  locationText: string;
  description: string;
  latitude: number;
  longitude: number;
  image: string | null;
  source: string;
  createdAt: number; // 🔥 여기가 바뀜!
}

export interface TrafficEvent {
  id: string;
  latitude: number;
  longitude: number;
  type: EventType;
  description?: string;
  locationText?: string;
  createdAt: number;
}

interface TrafficState {
  reports: TrafficReport[];
  events: TrafficEvent[];

  addBleEventFromPacket: (pkt: MobIotEventPacket) => void;
  addReport: (report: TrafficReport) => void;
}

function mapEventType(eventType: number): EventType {
  switch (eventType) {
    case 1: return "사고";
    case 2: return "공사";
    case 3: return "장애물";
    case 4: return "정체";
    default: return "행사";
  }
}

export const useTrafficStore = create<TrafficState>()((set, get) => ({
  reports: [],
  events: [],

  addBleEventFromPacket: (pkt) => {
    const type = mapEventType(pkt.eventType);
    const description = formatEventMessage(pkt);
    const id = `ble-${pkt.eventId}-${pkt.messageCode}`;

    set((state) => {
      const filtered = state.events.filter((e) => e.id !== id);
      return {
        ...state,
        events: [
          ...filtered,
          {
            id,
            latitude: pkt.nodeLat,
            longitude: pkt.nodeLon,
            type,
            description,
            locationText: `${pkt.nodeLat.toFixed(5)}, ${pkt.nodeLon.toFixed(5)}`,
            createdAt: Date.now(),
          },
        ],
      };
    });
  },

  addReport: (newReport) => {
    set((state) => ({
      reports: [newReport, ...state.reports],
    }));
  },
}));