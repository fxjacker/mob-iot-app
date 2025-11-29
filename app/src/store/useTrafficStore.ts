import { create } from "zustand";
import type { MobIotEventPacket } from "../ble/mobIotBle";
import { formatEventMessage } from "../ble/mobIotBle";

export type EventType = "사고" | "공사" | "행사" | "정체" | "장애물" | string;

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
  reports: any[];        // 너가 쓰던 타입 유지
  events: TrafficEvent[];

  // 🔥 새로 추가할 액션
  addBleEventFromPacket: (pkt: MobIotEventPacket) => void;
}

// 숫자 eventType을 Home에서 쓰는 한글 타입으로 매핑
function mapEventType(eventType: number): EventType {
  switch (eventType) {
    case 1:
      return "사고";
    case 2:
      return "공사";     // 작업→공사
    case 3:
      return "장애물";
    case 4:
      return "정체";
    default:
      return "행사";     // 기타
  }
}

export const useTrafficStore = create<TrafficState>()((set, get) => ({
  reports: [],
  events: [],

  addBleEventFromPacket: (pkt) => {
    const type = mapEventType(pkt.eventType);
    const description = formatEventMessage(pkt); // "OOm 북 방향에서 사고..." 문장

    // eventId + messageCode 기반으로 어느 정도 고유 ID 구성
    const id = `ble-${pkt.eventId}-${pkt.messageCode}`;

    set((state) => {
      // 같은 id면 덮어쓰고, 아니면 뒤에 붙이기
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
}));