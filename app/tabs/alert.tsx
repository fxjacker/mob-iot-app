import React from "react";
import { SafeAreaView, View, Text, FlatList, StyleSheet } from "react-native";
import { useTrafficStore } from "../src/store/useTrafficStore";

export default function Alert() {
  const reports = useTrafficStore((s) => s.reports);
  const events = useTrafficStore((s) => s.events);

  // 데이터 통합 및 정렬 (createdAt 기준 내림차순)
  const allData = React.useMemo(() => {
    // 1. 사용자 신고
    const formattedReports = reports.map((r) => ({
      id: r.id,
      type: r.type,
      description: r.description || "내용 없음",
      time: r.createdAt || Date.now(), // createdAt 사용
      locationText: r.locationText,
      source: "user",
    }));

    // 2. BLE 감지
    const formattedEvents = events.map((e) => ({
      id: e.id,
      type: e.type,
      description: e.description,
      time: e.createdAt,
      locationText: e.locationText || "위치 정보 없음",
      source: "ble",
    }));

    return [...formattedReports, ...formattedEvents].sort(
      (a, b) => b.time - a.time
    );
  }, [reports, events]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "사고": return "#FF3B30";
      case "공사": return "#FF9500";
      case "행사": return "#007AFF";
      case "정체": return "#5856D6";
      case "장애물": return "#FFCC00";
      default: return "#8E8E93";
    }
  };

  if (allData.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
            <Text style={styles.header}>실시간 알림</Text>
            <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>현재 등록된 알림이 없습니다.</Text>
            </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.header}>실시간 알림 ({allData.length})</Text>
        <FlatList
          data={allData}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingBottom: 20 }}
          renderItem={({ item }) => (
            <View style={[styles.card, { borderLeftColor: getTypeColor(item.type) }]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.type, { color: getTypeColor(item.type) }]}>{item.type}</Text>
                <Text style={styles.time}>{formatTime(item.time)}</Text>
              </View>
              <Text style={styles.title}>{item.description}</Text>
              <Text style={styles.location}>📍 {item.locationText}</Text>
              <Text style={styles.source}>
                {item.source === "user" ? "👤 사용자 신고" : "📡 Smart Road 감지"}
              </Text>
            </View>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  container: { flex: 1, backgroundColor: "#fff", paddingHorizontal: 16, paddingTop: 20 },
  header: { fontSize: 22, fontWeight: "bold", marginBottom: 16, color: "#333" },
  card: { backgroundColor: "#F9F9F9", padding: 14, borderRadius: 12, marginBottom: 12, borderLeftWidth: 6, elevation: 2 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  type: { fontWeight: "bold", fontSize: 16 },
  time: { fontSize: 12, color: "#999" },
  title: { fontSize: 15, color: "#333", marginBottom: 6, fontWeight: "500" },
  location: { fontSize: 13, color: "#666", marginBottom: 8 },
  source: { fontSize: 12, color: "#999", textAlign: "right", fontStyle: "italic" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", marginTop: 100 },
  emptyText: { fontSize: 15, color: "#888" },
});