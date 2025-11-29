// src/ble/useBle.ts
import { useEffect, useState, useCallback, useRef } from "react";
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

  // 🔒 동시 실행 막는 락
  const isScanningRef = useRef(false);
  const isConnectingRef = useRef(false);

  // 🔄 cleanup 시 항상 최신 값에 접근하기 위한 ref
  const connectedDeviceRef = useRef<Device | null>(null);
  const monitorSubRef = useRef<Subscription | null>(null);

  const startScan = useCallback(async () => {
    console.log("startScan 호출");

    // 이미 스캔 중이거나 연결 시도 중이면 바로 차단
    if (isScanningRef.current || isConnectingRef.current || connectedDeviceRef.current) {
      console.log("⚠️ 이미 스캔/연결 중이라 startScan 무시");
      return;
    }

    isScanningRef.current = true;

    try {
      await requestBlePermissionsIfNeeded();
      console.log("BLE 권한 확인 완료");

      setError(null);
      setIsScanning(true);

      // --- 기존 notify 구독 정리 ---
      if (monitorSubRef.current) {
        try {
          monitorSubRef.current.remove();
          console.log("이전 notify 구독 제거 완료");
        } catch (e) {
          console.log("이전 notify 구독 제거 중 오류(무시 가능):", e);
        }
        monitorSubRef.current = null;
        setMonitorSub(null);
      }

      // --- 기존 연결 정리 ---
    if (connectedDeviceRef.current) {
      // 👇 여기서 타입 확정: Device
      const prev = connectedDeviceRef.current as Device;
      console.log("기존 연결 해제 시도:", prev.id);
      try {
        await bleManager.cancelDeviceConnection(prev.id);
        console.log("기존 연결 해제 성공");
      } catch (e: any) {
        const bleError = e as BleError;
        const code = bleError?.errorCode;
        const msg = bleError?.message || e?.message;
        if (
          code === BleErrorCode.OperationCancelled ||
          msg === "Operation was cancelled"
        ) {
          console.log("기존 연결: 이미 취소된 상태, 무시");
        } else {
          console.log("기존 연결 해제 중 다른 오류 발생:", e);
        }
      }
      connectedDeviceRef.current = null;
      setConnectedDevice(null);
    }

      // 혹시 남아 있는 이전 스캔이 있다면 중지
      try {
        bleManager.stopDeviceScan();
      } catch {}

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
            isScanningRef.current = false;
            bleManager.stopDeviceScan();
            return;
          }

          if (!device) return;

          const rawName = device.name ?? device.localName ?? "";
          const upper = rawName.toUpperCase();

          // 🔎 타깃 디바이스 필터링
          const isMobIotByName =
            upper.includes("MOBIOT") ||
            rawName === "MobIoT-GW" ||
            rawName === "RPi-Dummy" ||
            rawName === "MOBIOT-GW";

          if (!isMobIotByName) return;

          console.log("타깃 기기 발견:", rawName, device.id);

          // 이미 다른 연결 시도가 진행 중이면 무시
          if (isConnectingRef.current) {
            console.log("이미 다른 연결 시도 중, 이 디바이스는 패스");
            return;
          }
          isConnectingRef.current = true;
          isScanningRef.current = false;

          // 스캔 중지
          bleManager.stopDeviceScan();
          setIsScanning(false);

          try {
            // 연결
            const connected = await device.connect();
            console.log("연결 성공:", connected.id);

            setConnectedDevice(connected);
            connectedDeviceRef.current = connected;

            // 연결 성공했으니 연결 락 해제
            isConnectingRef.current = false;

            // 끊어졌을 때 처리
            bleManager.onDeviceDisconnected(connected.id, (disconnectError) => {
              console.log("🔌 디바이스 연결 끊김", disconnectError?.message);

              if (monitorSubRef.current) {
                try {
                  monitorSubRef.current.remove();
                } catch {}
                monitorSubRef.current = null;
                setMonitorSub(null);
              }

              connectedDeviceRef.current = null;
              setConnectedDevice(null);

              isConnectingRef.current = false;
              isScanningRef.current = false;
            });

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

            monitorSubRef.current = sub;
            setMonitorSub(sub);
          } catch (e: any) {
            console.log("연결/notify 설정 에러", e);
            setError(e?.message ?? "BLE 연결 실패");
            isConnectingRef.current = false;
          }
        },
      );
    } catch (e: any) {
      console.log("startScan error", e);
      setError(e?.message ?? "스캔 실패");
      setIsScanning(false);
      isScanningRef.current = false;
      isConnectingRef.current = false;
    }
  }, []);

  const stopScan = useCallback(() => {
    console.log("stopScan 호출");
    try {
      bleManager.stopDeviceScan();
    } catch {}
    setIsScanning(false);
    isScanningRef.current = false;
    // 연결 자체는 유지하고 싶으면 isConnectingRef만 초기화
    isConnectingRef.current = false;
  }, []);

  // 언마운트 시 정리 (한 번만)
  useEffect(() => {
    return () => {
      console.log("useBle cleanup (언마운트)");

      try {
        bleManager.stopDeviceScan();
      } catch {}

      isScanningRef.current = false;
      isConnectingRef.current = false;

      if (monitorSubRef.current) {
        try {
          monitorSubRef.current.remove();
        } catch {}
        monitorSubRef.current = null;
      }

      const device = connectedDeviceRef.current;
      if (device) {
        bleManager
          .cancelDeviceConnection(device.id)
          .catch(() => {});
        connectedDeviceRef.current = null;
      }
    };
  }, []);

  return {
    isScanning,
    connectedDevice,
    lastEvent,
    error,
    startScan,
    stopScan,
  };
}