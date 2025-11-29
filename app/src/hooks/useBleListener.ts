// src/hooks/useBleListener.ts
import { useEffect } from "react";
import { Platform } from "react-native";
import { useBle } from "../ble/useBle";              // 우리가 만든 BLE 훅
import { useTrafficStore } from "../store/useTrafficStore";

export default function useBleListener() {
  const { lastEvent, error, startScan, isScanning, stopScan } = useBle();
  const addBleEventFromPacket = useTrafficStore(
    (s) => s.addBleEventFromPacket,
  );

  // 🔹 화면(Home) 마운트 시 한 번 스캔 시작
  useEffect(() => {
    if (Platform.OS === "web") {
      console.log("BLE 비활성화 환경. Mock 데이터 사용 중");
      return;
    }

    console.log("useBleListener: BLE 스캔 시작");
    startScan();

    return () => {
      console.log("useBleListener: cleanup - 스캔 정지");
      stopScan?.();
    };
  }, [startScan, stopScan]);

  // 🔹 BLE에서 새 패킷(lastEvent) 들어올 때마다 store에 반영
  useEffect(() => {
    if (!lastEvent) return;

    console.log("useBleListener: 새 BLE 이벤트 → store 저장", lastEvent);
    addBleEventFromPacket(lastEvent);
  }, [lastEvent, addBleEventFromPacket]);

  // 필요하면 Home에서 상태 보고 싶을 때 쓰라고 반환해도 되고, 안 써도 됨
  return { lastEvent, error, isScanning };
}