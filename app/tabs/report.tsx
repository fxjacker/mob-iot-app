import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useTrafficStore } from "../src/store/useTrafficStore";

export default function Report() {
  const addReport = useTrafficStore((s) => s.addReport);
  
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState("");
  const [severity, setSeverity] = useState("");
  const [locationText, setLocationText] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | null>(null);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
    });
    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    if (!type || !locationText || !description) {
      Alert.alert("입력 오류", "유형, 위치, 설명은 필수입니다.");
      return;
    }

    setLoading(true);
    try {
      const geo = await Location.geocodeAsync(locationText);
      if (!geo || geo.length === 0) {
        Alert.alert("주소 오류", "위치를 찾을 수 없습니다.");
        setLoading(false);
        return;
      }

      const { latitude, longitude } = geo[0];

      // ✅ Store에 저장 (createdAt 포함)
      addReport({
        id: Date.now().toString(),
        type,
        severity,
        locationText,
        description,
        latitude,
        longitude,
        image,
        source: "user",
        createdAt: Date.now(), // timestamp -> createdAt
      });

      Alert.alert("신고 완료", "제보 감사합니다!");
      
      // 초기화
      setType("");
      setSeverity("");
      setLocationText("");
      setDescription("");
      setImage(null);
    } catch (error) {
      Alert.alert("에러", "처리 중 문제가 발생했습니다.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const renderTypeButton = (label: string, icon: any, color: string) => (
    <TouchableOpacity
      key={label}
      style={[
        styles.typeButton,
        type === label && { borderColor: color, backgroundColor: `${color}15` },
      ]}
      onPress={() => setType(label)}
    >
      <Ionicons name={icon} size={24} color={type === label ? color : "#888"} style={{ marginBottom: 5 }} />
      <Text style={[styles.typeText, { color: type === label ? color : "#333" }]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderSeverityButton = (label: string, color: string) => (
    <TouchableOpacity
      key={label}
      style={[
        styles.severityButton,
        severity === label && { borderColor: color, backgroundColor: `${color}15` },
      ]}
      onPress={() => setSeverity(label)}
    >
      <Text style={[styles.severityText, { color: severity === label ? color : "#333" }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.title}>교통 정보 신고</Text>

      <Text style={styles.subtitle}>신고 유형</Text>
      <View style={styles.row}>
        {renderTypeButton("사고", "warning-outline", "#FF3B30")}
        {renderTypeButton("공사", "construct-outline", "#FF9500")}
        {renderTypeButton("행사", "calendar-outline", "#007AFF")}
      </View>
      <View style={styles.row}>
        {renderTypeButton("정체", "car-outline", "#5856D6")}
        {renderTypeButton("장애물", "alert-circle-outline", "#FFCC00")}
        <View style={{ flex: 1, marginHorizontal: 5 }} />
      </View>

      <Text style={styles.subtitle}>심각도</Text>
      <View style={styles.row}>
        {renderSeverityButton("경미", "#8E8E93")}
        {renderSeverityButton("보통", "#FF9500")}
        {renderSeverityButton("심각", "#FF3B30")}
      </View>

      <Text style={styles.subtitle}>위치</Text>
      <View style={styles.inputContainer}>
        <Ionicons name="location-outline" size={18} color="#888" style={styles.icon} />
        <TextInput
          placeholder="예: 충주역, 한국교통대"
          style={styles.input}
          value={locationText}
          onChangeText={setLocationText}
        />
      </View>

      <Text style={styles.subtitle}>상세 설명</Text>
      <TextInput
        placeholder="상황을 설명해주세요"
        style={[styles.input, styles.textArea]}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <Text style={styles.subtitle}>사진 첨부</Text>
      <TouchableOpacity style={styles.imageBox} onPress={pickImage}>
        {image ? (
          <Image source={{ uri: image }} style={styles.imagePreview} />
        ) : (
          <>
            <Ionicons name="camera-outline" size={32} color="#888" />
            <Text style={{ color: "#888", marginTop: 4 }}>사진 추가</Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.submitButton, loading && { opacity: 0.7 }]} 
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>신고하기</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FB", padding: 24 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 24, color: "#1C1C1E" },
  subtitle: { fontSize: 16, fontWeight: "600", marginTop: 12, marginBottom: 8, color: "#3A3A3C" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  typeButton: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E5E5EA", borderRadius: 12, paddingVertical: 14, marginHorizontal: 4, backgroundColor: "#fff" },
  typeText: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  severityButton: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E5E5EA", borderRadius: 10, paddingVertical: 12, marginHorizontal: 4, backgroundColor: "#fff" },
  severityText: { fontSize: 14, fontWeight: "600" },
  inputContainer: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#E5E5EA", borderRadius: 10, backgroundColor: "#fff", paddingHorizontal: 12, marginBottom: 12, height: 50 },
  icon: { marginRight: 8 },
  input: { flex: 1, height: "100%", color: "#000" },
  textArea: { height: 100, textAlignVertical: "top", backgroundColor: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#E5E5EA", padding: 12 },
  imageBox: { height: 140, borderWidth: 1, borderColor: "#E5E5EA", borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginBottom: 30, borderStyle: "dashed" },
  imagePreview: { width: "100%", height: "100%", borderRadius: 12 },
  submitButton: { backgroundColor: "#007AFF", borderRadius: 14, paddingVertical: 16, alignItems: "center", marginBottom: 20 },
  submitText: { color: "#fff", fontWeight: "bold", fontSize: 17 },
});