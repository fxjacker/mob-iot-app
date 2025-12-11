import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useBleTraffic } from "../../src/hooks/useBleTraffic";
import { useTrafficStore } from "../../src/store/trafficStore";

export default function HomeScreen() {
  // 1. BLE 연결/수신 훅
  const { isConnected } = useBleTraffic();

  // 2. 전역 스토어에서 데이터 읽기
  const latestSignal = useTrafficStore((s) => s.latestSignal);
  const events = useTrafficStore((s) => s.events);
  const lastEvent = events.length > 0 ? events[0] : null;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* 상단 타이틀 */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.appTitle}>Mob-IoT</Text>
            <Text style={styles.appSubtitle}>충주 교통 정보 게이트웨이</Text>
          </View>
          <Ionicons name="car-sport-outline" size={28} color="#007AFF" />
        </View>

        {/* 1. BLE 연결 상태 카드 */}
        <View
          style={[
            styles.card,
            isConnected ? styles.cardConnected : styles.cardDisconnected,
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Ionicons
              name="bluetooth"
              size={20}
              color={isConnected ? "#34C759" : "#8E8E93"}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.cardTitle}>게이트웨이 상태</Text>
          </View>

          <View style={styles.row}>
            {isConnected ? (
              <Text style={styles.statusTextConnected}>
                KNUT_TRAFFIC_GW 에 연결됨
              </Text>
            ) : (
              <>
                <ActivityIndicator
                  size="small"
                  color="#666"
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.statusTextDisconnected}>
                  게이트웨이 찾는 중…
                </Text>
              </>
            )}
          </View>

          <Text style={styles.cardHint}>
            iOS 기기에서 블루투스가 켜져 있고, 앱은 백그라운드가 아닌지
            확인하세요.
          </Text>
        </View>

        {/* 2. 실시간 신호등 정보 카드 */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="stop-outline" size={20} color="#FF3B30" />
            <Text style={styles.cardTitle}>실시간 신호등</Text>
          </View>

          {latestSignal ? (
            <>
              <View style={styles.dataRow}>
                <Text style={styles.label}>신호</Text>
                <Text
                  style={[
                    styles.value,
                    {
                      color:
                        latestSignal.color === "RED"
                          ? "#FF3B30"
                          : latestSignal.color === "YELLOW"
                          ? "#FFCC00"
                          : "#34C759",
                      fontWeight: "700",
                    },
                  ]}
                >
                  {latestSignal.color}
                </Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.label}>남은 시간</Text>
                <Text style={styles.value}>{latestSignal.remain}초</Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.label}>방향 코드</Text>
                <Text style={styles.value}>{latestSignal.direction}</Text>
              </View>

              <Text style={styles.subText}>
                📍 {latestSignal.lat.toFixed(6)},{" "}
                {latestSignal.lon.toFixed(6)}
              </Text>
            </>
          ) : (
            <Text style={styles.placeholder}>
              아직 신호 데이터가 수신되지 않았습니다.
            </Text>
          )}
        </View>

        {/* 3. 마지막 이벤트 카드 */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="alert-circle-outline" size={20} color="#FF9500" />
            <Text style={styles.cardTitle}>마지막 도로 이벤트</Text>
          </View>

          {lastEvent ? (
            <>
              <View style={styles.dataRow}>
                <Text style={styles.label}>코드</Text>
                <Text style={styles.value}>{lastEvent.code}</Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.label}>이벤트 ID</Text>
                <Text style={styles.value}>
                  {lastEvent.id ?? lastEvent.event_id}
                </Text>
              </View>
              <View style={styles.dataRow}>
                <Text style={styles.label}>중요도</Text>
                <Text style={styles.value}>
                  {lastEvent.severity ?? "-"}
                </Text>
              </View>
              <Text style={styles.subText}>
                🕒 수신 시간:{" "}
                {new Date(lastEvent.createdAt).toLocaleTimeString()}
              </Text>
            </>
          ) : (
            <Text style={styles.placeholder}>
              아직 수신된 이벤트가 없습니다.
            </Text>
          )}
        </View>

        {/* 4. 간단 로그 요약 */}
        <View style={styles.smallCard}>
          <Text style={styles.logTitle}>
            이벤트 수신 수: {events.length} 건
          </Text>
          <Text style={styles.logHint}>
            자세한 디버깅용 리스트는 나중에 별도 화면(예: 이벤트 로그 탭)으로
            빼도 좋습니다.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F2F2F7", // iOS 시스템 배경 느낌
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 16,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
  },
  appSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  smallCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
    marginBottom: 20,
  },
  cardConnected: {
    borderLeftWidth: 4,
    borderLeftColor: "#34C759",
  },
  cardDisconnected: {
    borderLeftWidth: 4,
    borderLeftColor: "#8E8E93",
  },

  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 4,
    color: "#1F2933",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },

  statusTextConnected: {
    color: "#34C759",
    fontWeight: "600",
    fontSize: 15,
  },
  statusTextDisconnected: {
    color: "#6B7280",
    fontSize: 15,
  },
  cardHint: {
    marginTop: 8,
    fontSize: 11,
    color: "#9CA3AF",
  },

  dataRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  label: {
    fontSize: 14,
    color: "#6B7280",
  },
  value: {
    fontSize: 14,
    color: "#111827",
  },
  subText: {
    marginTop: 8,
    fontSize: 12,
    color: "#9CA3AF",
  },
  placeholder: {
    textAlign: "center",
    paddingVertical: 8,
    fontSize: 13,
    color: "#9CA3AF",
    fontStyle: "italic",
  },

  logTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  logHint: {
    marginTop: 4,
    fontSize: 11,
    color: "#9CA3AF",
  },
});
