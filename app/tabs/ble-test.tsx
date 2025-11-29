import React, { useMemo } from "react";
import { View, Text, Button, StyleSheet } from "react-native";
import { useBle } from "../src/ble/useBle";
import { formatEventMessage } from "../src/ble/mobIotBle";

export default function BleTestScreen() {
  const { isScanning, connectedDevice, lastEvent, error, startScan, stopScan } = useBle();

  const message = useMemo(() => {
    if (!lastEvent) return "아직 수신된 이벤트가 없습니다.";
    return formatEventMessage(lastEvent);
  }, [lastEvent]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mob-IoT BLE 테스트</Text>

      <View style={styles.row}>
        <Button
          title={isScanning ? "스캔 중..." : "스캔 시작"}
          onPress={startScan}
          disabled={isScanning}
        />
        <View style={{ width: 16 }} />
        <Button title="스캔 중지" onPress={stopScan} />
      </View>

      <Text style={styles.label}>
        연결 상태: {connectedDevice ? `연결됨 (${connectedDevice.name ?? connectedDevice.id})` : "연결 안 됨"}
      </Text>

      {error ? <Text style={styles.error}>에러: {error}</Text> : null}

      <View style={styles.box}>
        <Text style={styles.boxTitle}>마지막 수신 이벤트</Text>
        <Text>{message}</Text>

        {lastEvent && (
          <>
            <Text>위치: {lastEvent.nodeLat.toFixed(6)}, {lastEvent.nodeLon.toFixed(6)}</Text>
            <Text>거리: {lastEvent.distance}m / 방향: {lastEvent.directionLabel}</Text>
            <Text>범위: {lastEvent.range}m / 심각도: {lastEvent.severity}</Text>
            <Text>eventId: {lastEvent.eventId} / messageCode: 0x{lastEvent.messageCode.toString(16)}</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12, backgroundColor: "#fff" },
  title: { fontSize: 20, fontWeight: "600", marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center" },
  label: { marginTop: 8 },
  error: { marginTop: 8, color: "red" },
  box: { marginTop: 16, padding: 12, borderWidth: 1, borderColor: "#ccc", borderRadius: 8 },
  boxTitle: { fontWeight: "600", marginBottom: 4 },
});