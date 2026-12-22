import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axiosConfig";
import { useI18n } from "../i18n";
import { compressImage } from "../utils/imageCompress";

export default function LogistikFormBarangPage() {
  const { language } = useI18n();
  const tr = (id, en) => (language === "en" ? en : id);

  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user"));
  const role = user?.role;

  const basePath =
    role === "super_admin"
      ? "/super_admin"
      : "/admin";

  /* ================= STATE ================= */

  const [form, setForm] = useState({
    kode_barang: "",
    nama_barang: "",
    kategori: "",
    stok: "",
    lokasi: "",
    fotos: [],
  });

  const [loading, setLoading] = useState(false);
  const [previews, setPreviews] = useState([]);

  /* ================= HANDLE CHANGE ================= */

  const handleChange = async (e) => {

    const { name, value, files } = e.target;

    if (name === "foto") {
      const selected = Array.from(files || []);
      const limited = selected.slice(0, 6);

      if (selected.length > 6) {
        alert(tr("Maksimal 6 foto ❗", "Maximum 6 photos ❗"));
      }

      const compressed = await Promise.all(limited.map((f) => compressImage(f)));

      setForm((prev) => ({
        ...prev,
        fotos: compressed,
      }));

      setPreviews((prev) => {
        prev.forEach((u) => URL.revokeObjectURL(u));
        return compressed.map((f) => URL.createObjectURL(f));
      });

    } else {

      setForm({
        ...form,
        [name]: value,
      });

    }
  };

  /* ================= SUBMIT ================= */

  const handleSubmit = async (e) => {

    e.preventDefault();

    if (!form.kode_barang || !form.nama_barang || !form.kategori) {
      alert(tr("Mohon lengkapi data wajib ❗", "Please complete required fields ❗"));
      return;
    }

    try {

      setLoading(true);

      const formData = new FormData();

      formData.append("kode_barang", form.kode_barang);
      formData.append("nama_barang", form.nama_barang);
      formData.append("kategori", form.kategori);
      formData.append("stok", form.stok);
      formData.append("lokasi", form.lokasi);

      if (form.fotos?.length) {
        form.fotos.forEach((f) => formData.append("fotos[]", f));
      }

      await api.post(
        `/logistik-inventory`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      alert(tr("Barang berhasil ditambahkan ✅", "Item added successfully ✅"));

      navigate(`${basePath}/logistik/inventory`);

    } catch (err) {

      console.error("ERROR:", err.response?.data || err);

      if (err.response?.data?.message) {
        alert(err.response.data.message);
      } else {
        alert(tr("Gagal menambahkan barang ❌", "Failed to add item ❌"));
      }

    } finally {

      setLoading(false);

    }
  };

  return (
    <div>

      <h2 className="text-3xl font-bold mb-6">
        {tr("Tambah Barang Logistik", "Add Logistics Item")}
      </h2>

      <form
        onSubmit={handleSubmit}
        className="bg-white p-6 rounded-xl shadow space-y-4 max-w-xl"
      >

        <input
          type="text"
          name="kode_barang"
          placeholder={tr("Kode Barang", "Item Code")}
          value={form.kode_barang}
          onChange={handleChange}
          required
          className="w-full border p-3 rounded-lg"
        />

        <input
          type="text"
          name="nama_barang"
          placeholder={tr("Nama Barang", "Item Name")}
          value={form.nama_barang}
          onChange={handleChange}
          required
          className="w-full border p-3 rounded-lg"
        />

        <input
          type="text"
          name="kategori"
          placeholder={tr("Kategori", "Category")}
          value={form.kategori}
          onChange={handleChange}
          required
          className="w-full border p-3 rounded-lg"
        />

        <input
          type="number"
          name="stok"
          placeholder={tr("Stok", "Stock")}
          value={form.stok}
          onChange={handleChange}
          required
          min="0"
          className="w-full border p-3 rounded-lg"
        />

        <input
          type="text"
          name="lokasi"
          placeholder={tr("Lokasi Barang", "Item Location")}
          value={form.lokasi}
          onChange={handleChange}
          className="w-full border p-3 rounded-lg"
        />

        <div>
          <label className="block mb-1 text-sm font-medium">
            {tr("Foto Barang", "Item Photos")}
          </label>

          <input
            type="file"
            name="foto"
            accept="image/*"
            multiple
            onChange={handleChange}
            className="w-full border p-2 rounded-lg"
          />

          {previews.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {previews.map((src, idx) => (
                <img decoding="async" loading="lazy"
                  key={idx}
                  src={src}
                  alt={`Preview ${idx + 1}`}
                  className="w-24 h-24 object-cover rounded-lg border"
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-2">

          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? tr("Menyimpan...", "Saving...") : tr("Simpan", "Save")}
          </button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="bg-gray-300 px-5 py-2 rounded-lg hover:bg-gray-400"
          >
            {tr("Batal", "Cancel")}
          </button>

        </div>

      </form>

    </div>
  );
}
