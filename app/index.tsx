import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type Kopi = {
  id: number;
  nama: string;
  asal_daerah: string;
  harga: number;
};

function rupiah(n: number) {
  return "Rp " + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Alert.alert tidak menampilkan tombol di web, jadi dibedakan per platform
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
  const [data, setData] = useState<Kopi[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [nama, setNama] = useState("");
  const [asal, setAsal] = useState("");
  const [harga, setHarga] = useState("");
  const [editId, setEditId] = useState<number | null>(null);

  // READ
  const muat = useCallback(async () => {
    setMemuat(true);
    const { data, error } = await supabase
      .from("kopi")
      .select("*")
      .order("id", { ascending: true });

    if (error) setPesan("Gagal memuat: " + error.message);
    else setData(data as Kopi[]);
    setMemuat(false);
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const kosongkanForm = () => {
    setNama("");
    setAsal("");
    setHarga("");
    setEditId(null);
  };

  // CREATE dan UPDATE
  const simpan = async () => {
    const angka = Number(harga);
    if (
      !nama.trim() ||
      !asal.trim() ||
      !harga.trim() ||
      Number.isNaN(angka) ||
      angka < 0
    ) {
      setPesan("Nama, asal, dan harga (angka 0 atau lebih) wajib diisi.");
      return;
    }

    const isi = { nama: nama.trim(), asal_daerah: asal.trim(), harga: angka };
    const { error } =
      editId === null
        ? await supabase.from("kopi").insert(isi)
        : await supabase.from("kopi").update(isi).eq("id", editId);

    if (error) {
      setPesan("Gagal menyimpan: " + error.message);
      return;
    }

    setPesan(editId === null ? "Data ditambahkan." : "Data diperbarui.");
    kosongkanForm();
    muat();
  };

  const mulaiUbah = (k: Kopi) => {
    setEditId(k.id);
    setNama(k.nama);
    setAsal(k.asal_daerah);
    setHarga(String(k.harga));
    setPesan("");
  };

  // DELETE
  const hapus = (k: Kopi) =>
    konfirmasi(`Hapus ${k.nama}?`, async () => {
      const { error } = await supabase.from("kopi").delete().eq("id", k.id);
      if (error) setPesan("Gagal menghapus: " + error.message);
      else {
        setPesan("Data dihapus.");
        muat();
      }
    });

  const form = (
    <View style={s.form}>
      <Text style={s.judul}>Katalog Kopi Aceh</Text>
      {pesan !== "" && <Text style={s.pesan}>{pesan}</Text>}
      <TextInput
        style={s.input}
        placeholder="Nama kopi"
        value={nama}
        onChangeText={setNama}
      />
      <TextInput
        style={s.input}
        placeholder="Asal daerah"
        value={asal}
        onChangeText={setAsal}
      />
      <TextInput
        style={s.input}
        placeholder="Harga (angka)"
        value={harga}
        onChangeText={setHarga}
        keyboardType="numeric"
      />
      <View style={s.baris}>
        <Pressable style={s.tombol} onPress={simpan}>
          <Text style={s.teksTombol}>
            {editId === null ? "Tambah" : "Simpan perubahan"}
          </Text>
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
  layar: { flex: 1, backgroundColor: "#f6f1ea" },
  form: { marginBottom: 12 },
  judul: { fontSize: 22, fontWeight: "bold", color: "#4a2c17", marginBottom: 8 },
  pesan: {
    backgroundColor: "#fff3cd",
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#c9b9a6",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#fff",
    marginBottom: 8,
  },
  baris: { flexDirection: "row", gap: 8, marginTop: 8 },
  tombol: {
    backgroundColor: "#4a2c17",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  abu: { backgroundColor: "#8a6d52" },
  merah: { backgroundColor: "#b3261e" },
  teksTombol: { color: "#fff" },
  kartu: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e6dccf",
  },
  nama: { fontSize: 18, fontWeight: "bold", color: "#4a2c17" },
  asal: { color: "#6b5646", marginBottom: 4 },
});