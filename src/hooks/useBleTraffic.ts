// src/hooks/useBleTraffic.ts
import { useEffect, useState, useMemo } from "react";
import { Platform, PermissionsAndroid } from "react-native";
import { BleManager, Device } from "react-native-ble-plx";
import { decode as atob } from "base-64";
import { useTrafficStore } from "../store/trafficStore";

const SERVICE_UUID = "A07498CA-AD5B-474E-940D-16F1FBE7E8CD";
const CHAR_UUID = "51FF12BB-3ED8-46E5-B4F9-D64E2FEC021B";
const DEVICE_NAME = "KNUT_TRAFFIC_GW";

export function useBleTraffic() {
  const [isConnected, setIsConnected] = useState(false);
  const manager = useMemo(() => new BleManager(), []);

  const { updateSignal, addEvent } = useTrafficStore();

  const handleData = (base64Value: string) => {
    try {
      const jsonString = atob(base64Value);
      const data = JSON.parse(jsonString);
      console.log("[BLE] 수신 데이터:", data);

      if (data.msg_type === "SIGNAL") {
        updateSignal(data);
      } else if (data.msg_type === "EVENT") {
        addEvent({
          ...data,
          id: String(data.id ?? data.event_id ?? Date.now()),
          createdAt: data.createdAt ?? Date.now(),
        });
      }
    } catch (e) {
      console.log("[BLE] Parsing Error:", e);
    }
  };

  const connectToDevice = async (device: Device) => {
    try {
      console.log("[BLE] 연결 시도:", device.name, device.id);
      const connectedDevice = await device.connect();
      console.log("[BLE] 연결 성공:", connectedDevice.id);

      await connectedDevice.discoverAllServicesAndCharacteristics();
      console.log("[BLE] 서비스/특성 검색 완료");

      setIsConnected(true);

      connectedDevice.monitorCharacteristicForService(
        SERVICE_UUID,
        CHAR_UUID,
        (error, characteristic) => {
          if (error) {
            console.log("[BLE] Monitor Error RAW:", error);
            console.log(
              "[BLE] Monitor Error detail:",
              "code =", error.errorCode,
              "reason =", error.reason,
              "attErrorCode =", error.attErrorCode,
              "iosErrorCode =", error.iosErrorCode
            );
            setIsConnected(false);
            return;
          }

          if (characteristic?.value) {
            handleData(characteristic.value);
          } else {
            console.log("[BLE] Monitor 콜백, value 없음");
          }
        }
      );

      console.log("[BLE] monitor 등록 완료");
    } catch (e) {
      console.log("[BLE] Connection Failed:", e);
      setIsConnected(false);
    }
  };

  const scanAndConnect = () => {
    console.log("[BLE] 스캔 시작");

    // service UUID로 필터링 하는 버전 (이 기기만 잡도록)
    manager.startDeviceScan([SERVICE_UUID], null, (error, device) => {
      if (error) {
        console.log("[BLE] Scan Error:", error);
        return;
      }

      if (!device) return;

      console.log(
        "[BLE] 발견:",
        device.name,
        "| id:",
        device.id,
        "| serviceUUIDs:",
        device.serviceUUIDs
      );

      // 이름까지 일치하면 연결
      if (device.name === DEVICE_NAME) {
        console.log("[BLE] ★ 게이트웨이 발견!", device.id);
        manager.stopDeviceScan();
        connectToDevice(device);
      }
    });
  };

  useEffect(() => {
    console.log("[BLE] useBleTraffic init");

    const init = async () => {
      if (Platform.OS === "android") {
        console.log("[BLE] 안드 권한 요청");
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ]);
      }

      // iOS에서는 일단 바로 스캔 (dev client에 블루투스 권한 설명만 넣어두면 됨)
      scanAndConnect();
    };

    init();

    return () => {
      console.log("[BLE] cleanup: scan stop & manager destroy");
      try {
        manager.stopDeviceScan();
      } catch {}
      manager.destroy();
    };
  }, [manager]);

  return { isConnected };
}
