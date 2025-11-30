// src/store/useTrafficStore.ts
import { create } from "zustand";
import type { MobIotEventPacket } from "../ble/mobIotBle";
import { formatEventMessage } from "../ble/mobIotBle";

export type EventType =
  | "사고"
  | "공사"
  | "행사"
  | "정체"
  | "장애물"
  | "신호등"
  | string;

// 🔦 신호등 색/방향 타입
export type TrafficColor = "RED" | "YELLOW" | "GREEN";
export type TrafficDirection = "NS" | "EW";

// 🔦 상단 배너용 신호등 상태
export interface TrafficSignal {
  direction: TrafficDirection; // "NS" | "EW"
  color: TrafficColor;         // "RED" | "YELLOW" | "GREEN"
  updatedAt: number;           // 상태가 바뀐 시각 (Date.now())
}

// ✅ timestamp -> createdAt으로 통일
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
  createdAt: number;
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

  latestTraffic?: TrafficSignal; // 🔦 신호등 최신 상태

  addBleEventFromPacket: (pkt: MobIotEventPacket) => void;
  addReport: (report: TrafficReport) => void;
}

// 사건/공사/장애물/정체 등 일반 이벤트 매핑
function mapEventType(eventType: number): EventType {
  switch (eventType) {
    case 1:
      return "사고";
    case 2:
      return "공사";
    case 3:
      return "장애물";
    case 4:
      return "정체";
    default:
      return "행사";
  }
}

// 🔦 신호등 패킷(eventType 1~6)을 색/방향으로 변환
function mapTrafficSignalFromPacket(pkt: MobIotEventPacket): TrafficSignal {
  // 신호등 서버 정의:
  // 1: NS GREEN, 2: NS YELLOW, 3: NS RED
  // 4: EW GREEN, 5: EW YELLOW, 6: EW RED

  let color: TrafficColor = "RED";
  let direction: TrafficDirection = "NS";

  switch (pkt.eventType) {
    // NS 방향
    case 1:
      color = "GREEN";
      direction = "NS";
      break;
    case 2:
      color = "YELLOW";
      direction = "NS";
      break;
    case 3:
      color = "RED";
      direction = "NS";
      break;

    // EW 방향
    case 4:
      color = "GREEN";
      direction = "EW";
      break;
    case 5:
      color = "YELLOW";
      direction = "EW";
      break;
    case 6:
      color = "RED";
      direction = "EW";
      break;

    // 혹시 빠진 값 들어오면 기본값
    default:
      color = "RED";
      direction = "NS";
  }

  return {
    direction,
    color,
    updatedAt: Date.now(),
  };
}

export const useTrafficStore = create<TrafficState>()((set) => ({
  reports: [],
  events: [],
  latestTraffic: undefined,

  // ⚙ BLE 패킷 하나 들어올 때마다 호출
  addBleEventFromPacket: (pkt) => {
    console.log(
      "[BLE] pkt infoType=",
      (pkt as any).infoType,
      "eventType=",
      pkt.eventType,
      "messageCode=",
      pkt.messageCode
    );

    // 1️⃣ "신호등"인지 판단하는 조건
    //    - infoType === 1  (신호등용)
    //    - eventType 1~6   (신호등 서버에서 쓰는 값)
    const isTrafficSignal =
      (pkt as any).infoType === 1 &&
      pkt.eventType >= 1 &&
      pkt.eventType <= 6;

    // 2️⃣ 신호등이면 상단 배너 상태 업데이트
    if (isTrafficSignal) {
      const signal = mapTrafficSignalFromPacket(pkt);
      set((state) => ({
        ...state,
        latestTraffic: signal,
      }));
      // ❗ 여기서 더 이상 return 안 함
      //    → 신호등 패킷도 아래에서 events에 같이 저장됨
    }

    // 3️⃣ 모든 패킷은 events에도 넣는다.
    //    (신호등 패킷은 type을 "신호등"으로 따로 표시)
    const type: EventType = isTrafficSignal
      ? "신호등"
      : mapEventType(pkt.eventType);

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
            locationText: `${pkt.nodeLat.toFixed(5)}, ${pkt.nodeLon.toFixed(
              5
            )}`,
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