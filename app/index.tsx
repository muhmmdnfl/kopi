import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Image, Platform,
  Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { auth, googleProvider } from "../lib/firebase";
import { supabase } from "../lib/supabase";

type Kopi = { id: number; nama: string; asal_daerah: string; harga: number };

const PESAN_ERROR_LOGIN: Record<string, string> = {
  "auth/popup-closed-by-user": "Jendela login ditutup sebelum selesai. Silakan coba lagi.",
  "auth/popup-blocked": "Popup diblokir browser. Izinkan popup untuk situs ini.",
  "auth/cancelled-popup-request": "Permintaan login dibatalkan. Silakan coba lagi.",
  "auth/unauthorized-domain": "Domain ini belum diizinkan di Firebase Authentication.",
  "auth/network-request-failed": "Koneksi internet bermasalah.",
};

function rupiah(n: number) {
  return "Rp " + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function konfirmasi(pesan: string, onYa: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(pesan)) onYa();
  } else {
    Alert.alert("Konfirmasi", pesan, [
      { text: "Batal", style: "cancel" },
      { text: "Hapus", style: "destructive", onPress: onYa },
    ]);
  }
}

export default function Index() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [data, setData] = useState<Kopi[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [nama, setNama] = useState("");
  const [asal, setAsal] = useState("");
  const [harga, setHarga] = useState("");
  const [editId, setEditId] = useState<number | null>(null);

  // Pantau status login Firebase (login, logout, refresh)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // READ data kopi dari Supabase
  const muat = useCallback(async () => {
    setMemuat(true);
    const { data, error } = await supabase
      .from("kopi").select("*").order("id", { ascending: true });
    if (error) setPesan("Gagal memuat: " + error.message);
    else setData(data as Kopi[]);
    setMemuat(false);
  }, []);

  useEffect(() => {
    if (user) muat();
  }, [user, muat]);

  const handleLogin = async () => {
    if (Platform.OS !== "web") {
      setLoginError("Login popup Google hanya berjalan di versi web (browser).");
      return;
    }
    setLoginLoading(true);
    setLoginError("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setLoginError(PESAN_ERROR_LOGIN[err?.code] || "Login gagal: " + (err?.message || ""));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const kosongkanForm = () => {
    setNama(""); setAsal(""); setHarga(""); setEditId(null);
  };

  // CREATE dan UPDATE
  const simpan = async () => {
    const angka = Number(harga);
    if (!nama.trim() || !asal.trim() || !harga.trim() || Number.isNaN(angka) || angka < 0) {
      setPesan("Nama, asal, dan harga (angka 0 atau lebih) wajib diisi.");
      return;
    }
    const isi = { nama: nama.trim(), asal_daerah: asal.trim(), harga: angka };
    const { error } =
      editId === null
        ? await supabase.from("kopi").insert(isi)
        : await supabase.from("kopi").update(isi).eq("id", editId);
    if (error) { setPesan("Gagal menyimpan: " + error.message); return; }
    setPesan(editId === null ? "Data ditambahkan." : "Data diperbarui.");
    kosongkanForm();
    muat();
  };

  const mulaiUbah = (k: Kopi) => {
    setEditId(k.id); setNama(k.nama); setAsal(k.asal_daerah);
    setHarga(String(k.harga)); setPesan("");
  };

  // DELETE
  const hapus = (k: Kopi) =>
    konfirmasi(`Hapus ${k.nama}?`, async () => {
      const { error } = await supabase.from("kopi").delete().eq("id", k.id);
      if (error) setPesan("Gagal menghapus: " + error.message);
      else { setPesan("Data dihapus."); muat(); }
    });

  // Loading awal status login
  if (authLoading) {
    return (
      <View style={s.tengah}>
        <ActivityIndicator size="large" color="#4a2c17" />
        <Text style={s.sub}>Memeriksa sesi login...</Text>
      </View>
    );
  }

  // Halaman Login (jika belum masuk)
  if (!user) {
    return (
      <View style={s.tengah}>
        <View style={s.kartuLogin}>
          <Text style={s.judul}>☕ Katalog Kopi Aceh</Text>
          <Text style={s.sub}>Masuk dengan akun Google untuk mengelola katalog kopi.</Text>
          <Pressable
            style={[s.tombolGoogle, loginLoading && s.nonaktif]}
            onPress={handleLogin}
            disabled={loginLoading}
          >
            <Text style={s.gIcon}>G</Text>
            <Text style={s.teksGoogle}>
              {loginLoading ? "Memproses..." : "Masuk dengan Google"}
            </Text>
          </Pressable>
          {loginError !== "" && <Text style={s.errorLogin}>{loginError}</Text>}
        </View>
      </View>
    );
  }

  // Halaman Katalog (jika sudah login)
  const form = (
    <View style={s.form}>
      <View style={s.profil}>
        {user.photoURL ? (
          <Image source={{ uri: user.photoURL }} style={s.avatar} />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={s.namaProfil}>{user.displayName || "Pengguna"}</Text>
          <Text style={s.emailProfil}>{user.email}</Text>
        </View>
        <Pressable style={[s.tombol, s.merah]} onPress={handleLogout}>
          <Text style={s.teksTombol}>Keluar</Text>
        </Pressable>
      </View>

      <Text style={s.judul}>☕ Katalog Kopi Aceh (Edisi Kelas)</Text>
      {pesan !== "" && <Text style={s.pesan}>{pesan}</Text>}
      <TextInput style={s.input} placeholder="Nama kopi" value={nama} onChangeText={setNama} />
      <TextInput style={s.input} placeholder="Asal daerah" value={asal} onChangeText={setAsal} />
      <TextInput style={s.input} placeholder="Harga (angka)" value={harga} onChangeText={setHarga} keyboardType="numeric" />
      <View style={s.baris}>
        <Pressable style={s.tombol} onPress={simpan}>
          <Text style={s.teksTombol}>{editId === null ? "Tambah" : "Simpan perubahan"}</Text>
        </Pressable>
        {editId !== null && (
          <Pressable style={[s.tombol, s.abu]} onPress={kosongkanForm}>
            <Text style={s.teksTombol}>Batal</Text>
          </Pressable>
        )}
      </View>
      {memuat && <ActivityIndicator style={{ marginTop: 12 }} />}
    </View>
  );

  return (
    <FlatList
      style={s.layar}
      contentContainerStyle={{ padding: 16 }}
      data={data}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={form}
      ListEmptyComponent={!memuat ? <Text>Belum ada data kopi.</Text> : null}
      renderItem={({ item }) => (
        <View style={s.kartu}>
          <Text style={s.nama}>{item.nama}</Text>
          <Text style={s.asal}>{item.asal_daerah}</Text>
          <Text>{rupiah(item.harga)}</Text>
          <View style={s.baris}>
            <Pressable style={s.tombol} onPress={() => mulaiUbah(item)}>
              <Text style={s.teksTombol}>Ubah</Text>
            </Pressable>
            <Pressable style={[s.tombol, s.merah]} onPress={() => hapus(item)}>
              <Text style={s.teksTombol}>Hapus</Text>
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({
  tengah: { flex: 1, backgroundColor: "#f6f1ea", justifyContent: "center", alignItems: "center", padding: 16 },
  kartuLogin: { width: "100%", maxWidth: 380, backgroundColor: "#fff", borderRadius: 16, padding: 28, borderWidth: 1, borderColor: "#e6dccf", alignItems: "center" },
  sub: { color: "#6b5646", textAlign: "center", marginBottom: 20, marginTop: 6 },
  tombolGoogle: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: "#cbd5e1", backgroundColor: "#fff" },
  nonaktif: { opacity: 0.6 },
  gIcon: { fontSize: 18, fontWeight: "bold", color: "#4285f4" },
  teksGoogle: { fontSize: 15, fontWeight: "600", color: "#1e293b" },
  errorLogin: { color: "#b3261e", marginTop: 12, textAlign: "center", fontSize: 13 },
  profil: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: "#e6dccf" },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  namaProfil: { fontWeight: "bold", color: "#4a2c17", fontSize: 15 },
  emailProfil: { color: "#6b5646", fontSize: 12 },
  layar: { flex: 1, backgroundColor: "#f6f1ea" },
  form: { marginBottom: 12 },
  judul: { fontSize: 22, fontWeight: "bold", color: "#4a2c17", marginBottom: 8 },
  pesan: { backgroundColor: "#fff3cd", padding: 8, borderRadius: 6, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#c9b9a6", borderRadius: 8, padding: 10, backgroundColor: "#fff", marginBottom: 8 },
  baris: { flexDirection: "row", gap: 8, marginTop: 8 },
  tombol: { backgroundColor: "#4a2c17", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8 },
  abu: { backgroundColor: "#8a6d52" },
  merah: { backgroundColor: "#b3261e" },
  teksTombol: { color: "#fff" },
  kartu: { backgroundColor: "#fff", borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#e6dccf" },
  nama: { fontSize: 18, fontWeight: "bold", color: "#4a2c17" },
  asal: { color: "#6b5646", marginBottom: 4 },
});