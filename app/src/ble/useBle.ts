// src/ble/useBle.ts
import { useEffect, useState, useCallback } from "react";
import { PermissionsAndroid, Platform } from "react-native";
import {
  bleManager,
  MOBIOT_SERVICE_UUID,
  MOBIOT_EVENT_CHAR_UUID,
  parseMobIotPacketFromBase64,
  MobIotEventPacket,
} from "./mobIotBle";
import {
  Device,
  Subscription,
  BleError,
  BleErrorCode,
  Characteristic,
} from "react-native-ble-plx";

// 안드로이드에서 BLE 권한 요청
async function requestBlePermissionsIfNeeded() {
  if (Platform.OS !== "android") return;

  const isAndroid12OrAbove = Platform.Version >= 31;
  if (isAndroid12OrAbove) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    console.log("BLE 권한 결과 (Android 12+):", res);
  } else {
    const res = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    );
    console.log("BLE 권한 결과 (Android <12):", res);
  }
}

export function useBle() {
  const [isScanning, setIsScanning] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<Device | null>(null);
  const [lastEvent, setLastEvent] = useState<MobIotEventPacket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [monitorSub, setMonitorSub] = useState<Subscription | null>(null);

  const startScan = useCallback(async () => {
    console.log("startScan 호출");

    try {
      await requestBlePermissionsIfNeeded();
      console.log("BLE 권한 확인 완료");

      setError(null);
      setIsScanning(true);

      // --- 기존 notify 구독 정리 ---
      if (monitorSub) {
        try {
          monitorSub.remove();
          console.log("이전 notify 구독 제거 완료");
        } catch (e) {
          console.log("이전 notify 구독 제거 중 오류(무시 가능):", e);
        }
        setMonitorSub(null);
      }

      // --- 기존 연결 정리 ---
      if (connectedDevice) {
        console.log("기존 연결 해제 시도:", connectedDevice.id);
        try {
          await bleManager.cancelDeviceConnection(connectedDevice.id);
          console.log("기존 연결 해제 성공");
        } catch (e: any) {
          const bleError = e as BleError;
          const code = bleError?.errorCode;
          const msg = bleError?.message || e?.message;

          // 이미 취소된 작업이면 무시
          if (
            code === BleErrorCode.OperationCancelled ||
            msg === "Operation was cancelled"
          ) {
            console.log("기존 연결: 이미 취소된 상태, 무시");
          } else {
            console.log("기존 연결 해제 중 다른 오류 발생:", e);
          }
        }
        setConnectedDevice(null);
      }

      console.log("스캔 시작 시도");

      bleManager.startDeviceScan(
        null,
        null,
        async (scanError: BleError | null, device: Device | null) => {
          console.log(
            "스캔 콜백 호출",
            scanError ? scanError.message : null,
            device?.name,
            device?.id,
          );

          if (scanError) {
            console.log("scan error", scanError);
            setError(scanError.message);
            setIsScanning(false);
            bleManager.stopDeviceScan();
            return;
          }

          if (!device) return;

          const rawName = device.name ?? device.localName ?? "";
          const name = rawName.toUpperCase();

          // 🔎 타깃 디바이스 필터링
          const isMobIotByName =
            name.includes("MOBIOT") ||
            rawName === "MobIoT-GW" ||
            rawName === "RPi-Dummy" ||
            rawName === "MOBIOT-GW";

          // 필요하면 ID로 고정 필터링 (예: 실제 GW ID가 확정된 경우)
          // const isTargetId = device.id === "280BF707-6A3E-5697-51FB-2DD51C8C2E5B";

          if (!isMobIotByName) {
            // if (!isTargetId) return;
            return;
          }

          console.log("타깃 기기 발견:", rawName, device.id);

          // 스캔 중지
          bleManager.stopDeviceScan();
          setIsScanning(false);

          try {
            // 연결
            const connected = await device.connect();
            console.log("연결 성공:", connected.id);
            setConnectedDevice(connected);

            // 서비스/캐릭터리스틱 검색
            const withServices =
              await connected.discoverAllServicesAndCharacteristics();

            // notify 구독 설정
            const sub = withServices.monitorCharacteristicForService(
              MOBIOT_SERVICE_UUID,
              MOBIOT_EVENT_CHAR_UUID,
              (
                notifyError: BleError | null,
                characteristic: Characteristic | null,
              ) => {
                if (notifyError) {
                  console.log("notify error", notifyError);
                  setError(notifyError.message);
                  return;
                }
                if (!characteristic?.value) return;

                const packet = parseMobIotPacketFromBase64(
                  characteristic.value,
                );
                if (!packet) return;

                console.log("이벤트 패킷 수신:", packet);
                setLastEvent(packet);
              },
            );

            setMonitorSub(sub);
          } catch (e: any) {
            console.log("연결/notify 설정 에러", e);
            setError(e?.message ?? "BLE 연결 실패");
          }
        },
      );
    } catch (e: any) {
      console.log("startScan error", e);
      setError(e?.message ?? "스캔 실패");
      setIsScanning(false);
    }
  }, [connectedDevice, monitorSub]);

  const stopScan = useCallback(() => {
    console.log("stopScan 호출");
    bleManager.stopDeviceScan();
    setIsScanning(false);
  }, []);

  // 언마운트 시 정리 (한 번만)
  useEffect(() => {
    return () => {
      console.log("useBle cleanup (언마운트)");
      try {
        bleManager.stopDeviceScan();
      } catch {}

      try {
        monitorSub?.remove();
      } catch {}

      if (connectedDevice) {
        bleManager
          .cancelDeviceConnection(connectedDevice.id)
          .catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 🔥 deps 비우기: 언마운트 시에만 실행

  return {
    isScanning,
    connectedDevice,
    lastEvent,
    error,
    startScan,
    stopScan,
  };
}