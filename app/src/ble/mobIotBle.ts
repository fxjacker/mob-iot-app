
import { BleManager } from "react-native-ble-plx";
import { Buffer } from "buffer";

export const bleManager = new BleManager();

// RN 환경에서 Buffer 사용 가능하도록(혹시 모를 안전장치)
(global as any).Buffer = (global as any).Buffer || Buffer;

// === 라즈베리 BLE 서버와 맞춘 UUID ===
export const MOBIOT_SERVICE_UUID = "0000abcd-0000-1000-8000-00805f9b34fb";
export const MOBIOT_EVENT_CHAR_UUID = "0000dcba-0000-1000-8000-00805f9b34fb";

// 8방향 코드 → 문자열
const DIRECTION_MAP: Record<number, string> = {
  0: "북",
  1: "북동",
  2: "동",
  3: "남동",
  4: "남",
  5: "남서",
  6: "서",
  7: "북서",
};

// 패킷 구조 타입 정의
export interface MobIotEventPacket {
  // Header
  nodeLat: number;       // 위도 (예: 36.962886)
  nodeLon: number;       // 경도
  nodeId: number;        // 0~65535
  infoType: number;      // 상위 정보 타입

  // Body
  eventId: number;       // 이벤트 고유 ID
  eventType: number;     // 1=사고, 2=작업, 3=장애물, 4=정체 등
  distance: number;      // m 단위
  directionCode: number; // 0~7
  directionLabel: string;// "북", "북동" 등
  range: number;         // 작업/정체 길이
  severity: number;      // 1=경미,2=보통,3=심각
  messageCode: number;   // 0x10 ~ 0x44 등
}

// Base64 → MobIotEventPacket 파싱
export function parseMobIotPacketFromBase64(base64: string): MobIotEventPacket | null {
  if (!base64) return null;

  const buf = Buffer.from(base64, "base64");
  if (buf.length < 21) {
    console.warn("MobIoT 패킷 길이가 21바이트 미만입니다:", buf.length);
    return null;
  }

  // 인덱스 매핑 (big-endian)
  const nodeLatInt  = buf.readInt32BE(0);   // 0~3
  const nodeLonInt  = buf.readInt32BE(4);   // 4~7
  const nodeId      = buf.readUInt16BE(8);  // 8~9
  const infoType    = buf.readUInt8(10);    // 10

  const eventId     = buf.readUInt16BE(11); // 11~12
  const eventType   = buf.readUInt8(13);    // 13
  const distance    = buf.readUInt16BE(14); // 14~15
  const direction   = buf.readUInt8(16);    // 16
  const range       = buf.readUInt8(17);    // 17
  const severity    = buf.readUInt8(18);    // 18
  const messageCode = buf.readUInt16BE(19); // 19~20

  const directionLabel = DIRECTION_MAP[direction] ?? "알수없음";

  return {
    nodeLat: nodeLatInt / 1_000_000,
    nodeLon: nodeLonInt / 1_000_000,
    nodeId,
    infoType,
    eventId,
    eventType,
    distance,
    directionCode: direction,
    directionLabel,
    range,
    severity,
    messageCode,
  };
}

// 사람이 읽기 좋은 한 줄짜리 설명
export function formatEventMessage(pkt: MobIotEventPacket): string {
  const dir   = pkt.directionLabel;
  const dist  = pkt.distance;
  const range = pkt.range;

  if (pkt.eventType === 1) {
    return `${dist}m ${dir} 방향에서 사고가 발생했습니다. 감속하세요.`;
  }
  if (pkt.eventType === 2) {
    return `${dist}m ${dir} 방향부터 ${range}m 구간 도로 작업 중입니다.`;
  }
  if (pkt.eventType === 3) {
    return `${dist}m ${dir} 방향에 장애물이 있습니다. 주의 운전하세요.`;
  }
  if (pkt.eventType === 4) {
    return `${dist}m ${dir} 방향부터 ${range}m 구간 정체가 발생했습니다.`;
  }
  return `이벤트(${pkt.messageCode})가 감지되었습니다.`;
}