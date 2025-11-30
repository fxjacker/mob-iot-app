// 예: app/Home.tsx 또는 app/(tabs)/index.tsx
import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  StatusBar,
} from "react-native";
import MapView, { Circle, Marker, Region } from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";

import useBleListener from "../src/hooks/useBleListener";
import { useTrafficStore } from "../src/store/useTrafficStore";
import type {
  EventType,
  TrafficSignal,
} from "../src/store/useTrafficStore";

// =====================
// 신호등 배너 컴포넌트
// (애니메이션 제거 버전)
// =====================
function TrafficSignalBanner({ signal }: { signal?: TrafficSignal }) {
  if (!signal) return null;

  const { direction, color } = signal;

  // 색상 매핑
  const bgColor =
    color === "RED"
      ? "#FF3B30"
      : color === "YELLOW"
      ? "#FFCC00"
      : "#34C759"; // GREEN

  const labelColor =
    color === "RED" ? "빨간불" : color === "YELLOW" ? "노란불" : "초록불";

  const dirLabel = direction === "NS" ? "남북 방향" : "동서 방향";

  const lightState = {
    RED: color === "RED",
    YELLOW: color === "YELLOW",
    GREEN: color === "GREEN",
  };

  return (
    <View
      style={[
        styles.trafficBanner,
        {
          borderColor: bgColor,
        },
      ]}
    >
      {/* 왼쪽: 3구 신호등 UI */}
      <View style={styles.trafficLightsBox}>
        <View
          style={[
            styles.lightDot,
            { backgroundColor: lightState.RED ? "#FF3B30" : "#FFC1C0" },
          ]}
        />
        <View
          style={[
            styles.lightDot,
            { backgroundColor: lightState.YELLOW ? "#FFCC00" : "#FFE9A6" },
          ]}
        />
        <View
          style={[
            styles.lightDot,
            { backgroundColor: lightState.GREEN ? "#34C759" : "#B9F6CA" },
          ]}
        />
      </View>

      {/* 오른쪽: 설명 텍스트 */}
      <View style={styles.trafficTextBox}>
        <Text style={styles.trafficTitle}>
          {dirLabel} 신호{" "}
          <Text style={[styles.trafficTitle, { color: bgColor }]}>
            {labelColor}
          </Text>
        </Text>
        <Text style={styles.trafficSubText}>
          BLE 신호 기준 현재 교차로 상황입니다.
        </Text>
      </View>
    </View>
  );
}

export default function Home() {
  // BLE 리스너: 서버에서 오는 신호등/이벤트 패킷 구독
  useBleListener();

  // 전역 스토어 데이터
  const reports = useTrafficStore((s) => s.reports);
  const events = useTrafficStore((s) => s.events);
  const latestTraffic = useTrafficStore((s) => s.latestTraffic);

  const [region, setRegion] = useState<Region>({
    latitude: 37.554722,
    longitude: 126.970833,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  // 사용자 현재 위치 초기화
  useEffect(() => {
    const initLocation = async () => {
      if (Platform.OS !== "web") {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          console.log("위치 권한 거부됨");
          return;
        }

        try {
          const loc = await Location.getCurrentPositionAsync({});
          setRegion({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          });
        } catch (error) {
          console.error("위치 가져오기 실패:", error);
        }
      }
    };
    initLocation();
  }, []);

  // 신고 데이터 Circle용 변환
  const reportCircles = useMemo(() => {
    return reports.map((r) => ({
      id: r.id,
      latitude: r.latitude,
      longitude: r.longitude,
      type: r.type,
      description: r.description,
      color:
        r.type === "사고"
          ? "rgba(255, 59, 48, 0.4)" // iOS Red
          : r.type === "공사"
          ? "rgba(255, 149, 0, 0.4)" // iOS Orange
          : "rgba(0, 122, 255, 0.4)", // iOS Blue
    }));
  }, [reports]);

  // 지도 확대 정도에 따른 동적 반경
  const dynamicRadius = useMemo(() => {
    if (region.latitudeDelta < 0.01) return 40;
    if (region.latitudeDelta < 0.05) return 120;
    if (region.latitudeDelta < 0.1) return 300;
    return 500;
  }, [region.latitudeDelta]);

  const getIconName = (type: EventType) => {
    switch (type) {
      case "사고":
        return "alert-circle";
      case "공사":
        return "construct";
      case "행사":
        return "calendar";
      default:
        return "information-circle";
    }
  };

  const getIconColor = (type: EventType) => {
    switch (type) {
      case "사고":
        return "#FF3B30";
      case "공사":
        return "#FF9500";
      case "행사":
        return "#007AFF";
      default:
        return "#8E8E93"; // 회색 (기타 / 신호등 등)
    }
  };

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        region={region}
        showsUserLocation
        onRegionChangeComplete={(rgn) => setRegion(rgn)}
      >
        {/* BLE 감지 이벤트 (info_type=2 쪽 데이터들이 여기 들어온다고 가정) */}
        {events.map((ev) => (
          <Marker
            key={`event-${ev.id || ev.latitude}`}
            coordinate={{
              latitude: ev.latitude,
              longitude: ev.longitude,
            }}
            title={ev.type}
            description={ev.description || ev.locationText}
          >
            <Ionicons
              name={getIconName(ev.type)}
              size={28}
              color={getIconColor(ev.type)}
            />
          </Marker>
        ))}

        {/* 사용자 신고 표시 */}
        {reportCircles.map((r) => (
          <React.Fragment key={`report-${r.id}`}>
            <Circle
              center={{ latitude: r.latitude, longitude: r.longitude }}
              radius={dynamicRadius}
              strokeColor={r.color}
              fillColor={r.color}
            />
            <Marker
              coordinate={{
                latitude: r.latitude,
                longitude: r.longitude,
              }}
              title={r.type}
              description={r.description}
            >
              <Ionicons
                name={getIconName(r.type as EventType)}
                size={30}
                color={getIconColor(r.type as EventType)}
              />
            </Marker>
          </React.Fragment>
        ))}
      </MapView>

      {/* 🔹 지도 상단 오버레이 */}
      <View style={styles.overlayContainer}>
        {/* 🔦 신호등 배너 (신호등 패킷 들어오면 상단에 표시) */}
        <TrafficSignalBanner signal={latestTraffic} />

        {/* 기존 범례 + 정보 카드 */}
        <View style={styles.overlayRow}>
          <View style={styles.legendBox}>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#FF3B30" }]}
              />
              <Text style={styles.legendText}>사고</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#FF9500" }]}
              />
              <Text style={styles.legendText}>공사</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#007AFF" }]}
              />
              <Text style={styles.legendText}>행사/기타</Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={18} color="#007AFF" />
            <Text style={styles.infoText}>
              주변 {reports.length + events.length}건
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  overlayContainer: {
    position: "absolute",
    top:
      Platform.OS === "android"
        ? (StatusBar.currentHeight || 24) + 10
        : 60,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 10,
    alignItems: "center", // 배너 중앙 정렬
  },
  overlayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 8,
  },
  legendBox: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 10,
    padding: 10,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 3,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    height: 40,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  infoText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#333",
    marginLeft: 6,
  },

  // 🔦 신호등 배너 스타일
  trafficBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 4,
    elevation: 4,
    alignSelf: "stretch",
    minHeight: 52,
  },
  trafficLightsBox: {
    width: 26,
    borderRadius: 13,
    paddingVertical: 4,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "space-around",
    marginRight: 10,
  },
  lightDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginVertical: 3,
  },
  trafficTextBox: {
    flex: 1,
  },
  trafficTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111",
  },
  trafficSubText: {
    fontSize: 11,
    color: "#666",
    marginTop: 2,
  },
});