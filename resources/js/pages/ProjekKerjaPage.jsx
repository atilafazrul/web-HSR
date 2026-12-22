import React, { useState, useEffect, useRef, useMemo } from "react";

/** Simpan / pulihkan nomor halaman daftar setelah kembali dari halaman edit (route berbeda → unmount). */
function projekKerjaPaginationStorageKey(pathname) {
  return `projekKerja_returnPage:${pathname}`;
}

function readRestoredProjekKerjaPage(pathname) {
  if (typeof window === "undefined") return 1;
  try {
    const raw = sessionStorage.getItem(projekKerjaPaginationStorageKey(pathname));
    if (raw == null) return 1;
    sessionStorage.removeItem(projekKerjaPaginationStorageKey(pathname));
    const p = parseInt(raw, 10);
    return !Number.isNaN(p) && p >= 1 ? p : 1;
  } catch {
    return 1;
  }
}
import api from "../api/axiosConfig";
import { digitsOnly, formatRibuanId, nominalApiToInput, parseRibuanId } from "../utils/formatRupiahInput";
import { compressImage } from "../utils/imageCompress";
import { assertNoDuplicateBiayaItems } from "../utils/biayaDuplicateValidation";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useI18n } from "../i18n/index.jsx";
import { useDivisis } from "../utils/divisiConfig.jsx";
import { DashboardSurface, DashboardSectionHeading } from "../components/dashboard/DashboardPrimitives.jsx";
import { Skeleton } from "../components/ui/Skeleton";
import {
  Download,
  Eye,
  Trash2,
  Briefcase,
  User,
  MapPin,
  Calendar,
  FileText,
  Building,
  Activity,
  Settings,
  Edit3,
  ShoppingCart,
  Clock,
  DollarSign,
  Plus,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  X,
  ClipboardCheck,
} from "lucide-react";

function parseBiayaDateTime(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  // Legacy meta.at dari PHP toDateTimeString() (UTC tanpa suffix Z).
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw) && !raw.includes("T") && !/[Zz]|[+-]\d{2}:?\d{2}$/.test(raw)) {
    const d = new Date(`${raw.replace(" ", "T")}Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatBiayaDateTimeLabel(value) {
  const d = parseBiayaDateTime(value);
  if (!d) return "-";
  return d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });
}

function storagePhotoUrl(path) {
  if (!path) return "";
  const encoded = String(path)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `/storage/${encoded}`;
}

function buildPhotoItemsFromApi(row) {
  if (Array.isArray(row?.photo_items) && row.photo_items.length > 0) {
    return row.photo_items.map((p) => ({
      path: p.path || "",
      uploadedAt: p.uploaded_at || row.created_at || null,
    }));
  }
  const paths = row?.photo_paths ?? row?.photoPaths ?? [];
  return paths.map((path) => ({
    path,
    uploadedAt: row?.created_at ?? null,
  }));
}

function BiayaMetaFooter({ meta }) {
  if (!meta?.by) return null;
  const d = parseBiayaDateTime(meta.at);
  const dateStr =
    d
      ? d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })
      : "";
  return (
    <p className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-gray-200/80 flex items-start gap-1.5">
      <User size={12} className="shrink-0 mt-0.5 text-gray-400" />
      <span>
        Oleh: <span className="font-medium text-gray-600">{meta.by}</span>
        {dateStr ? <span className="text-gray-400">, {dateStr}</span> : null}
      </span>
    </p>
  );
}

const projekField =
  "w-full rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15";
const projekFieldDisabled = "w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600";

export default function ProjekKerjaPage() {
  const { language } = useI18n();
  const { divisis } = useDivisis();
  const navigate = useNavigate();
  const location = useLocation();
  const tr = (id, en) => (language === "en" ? en : id);

  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("user")));
  const role = user?.role;
  const divisiUser = user?.divisi;
  const isUserRole = role === "user";
  const canManageProject = role === "super_admin" || role === "admin";
  const basePath = role === "super_admin" ? "/super_admin" : role === "user" ? "/user" : "/admin";
  const canEditProjectByDivisi = (projectDivisi) =>
    canManageProject &&
    (role === "super_admin" ||
      String(projectDivisi || "")
        .toLowerCase()
        .trim() === String(divisiUser || "").toLowerCase().trim());

  const divisiLabel = (d) => {
    const key = String(d || "").toLowerCase().trim();
    const map = {
      sales: "Sales",
      it: "IT",
      service: "Service",
      kontraktor: "Kontraktor",
      logistik: "Logistik",
      purchasing: "Purchasing",
      siplah: "SIPLAH",
    };
    return map[key] || d || "-";
  };

  const divisiKey = (d) => String(d || "").toLowerCase().trim();
  const projectRelatedToDivisi = (item, targetDivisi) => {
    const target = divisiKey(targetDivisi);
    if (!target) return true;
    if (divisiKey(item?.divisi) === target) return true;
    const flow = Array.isArray(item?.divisi_flow) ? item.divisi_flow : [];
    return flow.some((d) => divisiKey(d) === target);
  };
  const isTransferredProjectInCurrentDivisiContext = (item) => {
    if (!currentDivisi) return false;
    const current = divisiKey(currentDivisi);
    const active = divisiKey(item?.divisi);
    return active !== current && projectRelatedToDivisi(item, currentDivisi);
  };
  const canOpenBiayaAction = (item) => {
    // Akun monitoring (role user): tidak akses biaya — hanya dokumen/foto.
    if (isUserRole) return false;
    if (role === "super_admin") return true;
    const sameAdminDivisi =
      role === "admin" &&
      divisiKey(item?.divisi) === divisiKey(divisiUser);
    return (
      sameAdminDivisi ||
      isTransferredProjectInCurrentDivisiContext(item) ||
      isInviteeOnProject(item) ||
      isStaffTerlibatOnProject(item)
    );
  };
  const canEditProjectAction = (item) => {
    if (isUserRole) return false;
    if (role === "super_admin") {
      return !isTransferredProjectInCurrentDivisiContext(item);
    }
    if (role === "admin") {
      return (
        divisiKey(item?.divisi) === divisiKey(divisiUser) &&
        !isTransferredProjectInCurrentDivisiContext(item)
      );
    }
    return false;
  };
  const canEditBiayaAction = (item) => {
    const inProgress =
      !Boolean(item?.is_archived) && String(item?.status || "").toLowerCase().trim() !== "selesai";

    if (!item) return false;

    // Proyek sudah ditandai lunas: kunci edit biaya untuk semua role (termasuk super admin).
    // Untuk mengubah biaya, super admin harus "Batalkan Lunas" dulu.
    if (Boolean(item.is_lunas)) return false;

    if (role === "super_admin") return true;
    if (isUserRole) return false;

    // Admin yang di-invite (lintas divisi): boleh isi biaya jika project masih berjalan.
    if (isInviteeOnProject(item) && inProgress) return true;

    if (role === "admin") {
      if (isStaffTerlibatOnProject(item) && inProgress) return true;
      const sameOrInvolvedDivisi = projectRelatedToDivisi(item, divisiUser);
      return sameOrInvolvedDivisi && inProgress;
    }
    return false;
  };
  const karyawanProjectList = (item) => {
    const karyawanFromString = String(item?.karyawan || "")
      .split(",")
      .map((v) => String(v || "").trim())
      .filter((v) => v !== "");
    const invitedUsers = Array.isArray(item?.invited_user_ids)
      ? item.invited_user_ids
        .map((v) => String(v || "").trim())
        .filter((v) => v !== "")
      : [];
    const arr = [
      item?.pic_karyawan,
      ...(Array.isArray(item?.karyawan_terlibat) ? item.karyawan_terlibat : []),
      ...karyawanFromString,
      ...invitedUsers,
    ]
      .map((v) => String(v || "").trim())
      .filter((v) => v !== "");
    return Array.from(new Set(arr));
  };
  const getCurrentKaryawanName = (item) => {
    const pic = String(item?.pic_karyawan || "").trim();
    if (pic) return pic;

    const terlibat = Array.isArray(item?.karyawan_terlibat)
      ? item.karyawan_terlibat.map((v) => String(v || "").trim()).filter(Boolean)
      : [];
    if (terlibat.length > 0) return terlibat[terlibat.length - 1];

    const fromString = String(item?.karyawan || "")
      .split(",")
      .map((v) => String(v || "").trim())
      .filter(Boolean);
    return fromString.length > 0 ? fromString[fromString.length - 1] : "-";
  };
  const invitedUserSet = (item) =>
    new Set(
      (Array.isArray(item?.invited_user_ids) ? item.invited_user_ids : [])
        .map((v) => String(v || "").trim())
        .filter(Boolean)
    );

  /** invited_user_ids: nama, email, atau id numerik (string/int) */
  const isInviteeOnProject = (item) => {
    if (!item || !user) return false;
    const raw = Array.isArray(item.invited_user_ids) ? item.invited_user_ids : [];
    const nameLc = String(user.name || "").trim().toLowerCase();
    const emailLc = String(user.email || "").trim().toLowerCase();
    const uid = user.id != null ? Number(user.id) : NaN;
    return raw.some((v) => {
      const s = String(v ?? "").trim();
      if (!s) return false;
      const sl = s.toLowerCase();
      if (nameLc && sl === nameLc) return true;
      if (emailLc && sl === emailLc) return true;
      if (Number.isFinite(uid) && /^\d+$/.test(s) && Number(s) === uid) return true;
      return false;
    });
  };

  /** Karyawan terdaftar di project (terlibat / PIC / kolom karyawan) — selaras API index */
  const isStaffTerlibatOnProject = (item) => {
    if (!item || !user || isUserRole) return false;
    const nameLc = String(user.name || "").trim().toLowerCase();
    const uidStr = user.id != null ? String(user.id) : "";
    if (!nameLc && !uidStr) return false;
    const terlibat = Array.isArray(item.karyawan_terlibat) ? item.karyawan_terlibat : [];
    for (const x of terlibat) {
      const s = String(x ?? "").trim();
      if (!s) continue;
      if (nameLc && s.toLowerCase() === nameLc) return true;
      if (uidStr && s === uidStr) return true;
    }
    const pic = String(item.pic_karyawan || "").trim().toLowerCase();
    if (nameLc && pic === nameLc) return true;
    const parts = String(item.karyawan || "")
      .split(",")
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (nameLc && parts.includes(nameLc)) return true;
    return false;
  };

  const getCurrentDivisi = () => {
    const pathSegments = location.pathname.split('/');
    const ProjekIndex = pathSegments.findIndex(seg => seg === 'projek');
    if (ProjekIndex > 0) {
      const divisiFromPath = pathSegments[ProjekIndex - 1];
      const matched = divisis.find(
        (d) => String(d.slug || "").toLowerCase() === divisiFromPath.toLowerCase()
      );
      if (matched) return matched.name;
      const divisiMap = {
        it: "IT",
        service: "Service",
        kontraktor: "Kontraktor",
        sales: "Sales",
        logistik: "Logistik",
        purchasing: "Purchasing",
        siplah: "SIPLAH",
      };
      return divisiMap[divisiFromPath.toLowerCase()] || divisiFromPath;
    }
    return null;
  };

  const currentDivisi = getCurrentDivisi();
  const isSelesaiContext = /\/(seles|selesai)(\/|$)/i.test(location.pathname);
  const isArchiveContext = /\/archive(\/|$)/i.test(location.pathname);

  useEffect(() => {
    if (!user) navigate("/");
  }, [user, navigate]);

  const getDefaultDivisi = () => {
    if (role === "super_admin" && currentDivisi) {
      return currentDivisi;
    }
    return "";
  };

  const initialForm = {
    divisi: "",
    jenis_pekerjaan: "",
    karyawan: "",
    alamat: "",
    status: "Dibuat",
    start_date: "",
    problem_description: "",
    barang_dibeli: "",
    file_folder_name: "",
    photo_folder_name: "",
  };

  const [form, setForm] = useState(initialForm);
  const [dataList, setDataList] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [salesUsers, setSalesUsers] = useState([]);
  const [inviteUsers, setInviteUsers] = useState([]);
  /** Lookup id → user untuk resolve token numerik di invited_user_ids (hindari "9 (Invite)" duplikat) */
  const [userByIdMap, setUserByIdMap] = useState(() => new Map());
  const [salesUsersLoading, setSalesUsersLoading] = useState(false);
  const [selectedSalesUsers, setSelectedSalesUsers] = useState([]);
  const [selectedInviteUsers, setSelectedInviteUsers] = useState([]);
  const [salesUserError, setSalesUserError] = useState("");
  const [inviteUserError, setInviteUserError] = useState("");
  const [karyawanInput, setKaryawanInput] = useState("");
  const [inviteUserInput, setInviteUserInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // State untuk pagination (pulihkan halaman setelah simpan/batal edit)
  const [currentPage, setCurrentPage] = useState(() =>
    readRestoredProjekKerjaPage(typeof window !== "undefined" ? window.location.pathname : "")
  );
  const itemsPerPage = 5; // jumlah item per halaman
  const projekListDepsKeyRef = useRef(null);

  const tableScrollRef = useRef(null);
  const [tableVisibleWidth, setTableVisibleWidth] = useState(0);

  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el) {
        setTableVisibleWidth(el.clientWidth);
      }
    };

    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    window.addEventListener("resize", updateWidth);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  // Modal deskripsi
  const [showDesc, setShowDesc] = useState(false);
  const [descText, setDescText] = useState("");
  const [editDesc, setEditDesc] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [newDesc, setNewDesc] = useState("");

  // Modal barang dibeli
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [barangText, setBarangText] = useState("");
  const [editBarang, setEditBarang] = useState(false);
  const [newBarang, setNewBarang] = useState("");

  // Modal timeline status
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [newStatus, setNewStatus] = useState("");

  // Modal biaya (jalan, pengeluaran, reimbursment) — banyak baris per kategori
  const [showUangModal, setShowUangModal] = useState(false);
  const [editUang, setEditUang] = useState(false);
  const [isSavingBiaya, setIsSavingBiaya] = useState(false);
  const [biayaPhotoPreview, setBiayaPhotoPreview] = useState(null);

  // State untuk modal konfirmasi status lunas
  const [showLunasConfirmModal, setShowLunasConfirmModal] = useState(false);
  const [lunasConfirmAction, setLunasConfirmAction] = useState(null);
  const [lunasConfirmProcessing, setLunasConfirmProcessing] = useState(false);

  // State untuk modal konfirmasi hapus baris biaya
  const [showDeleteBiayaRowModal, setShowDeleteBiayaRowModal] = useState(false);
  const [deleteBiayaRowAction, setDeleteBiayaRowAction] = useState(null);

  // State untuk kompresi foto biaya
  const [compressingPhotoKey, setCompressingPhotoKey] = useState(null);

  // Modal konfirmasi hapus project
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState(null);
  const [deletingProject, setDeletingProject] = useState(false);

  const emptyBiayaRow = () => ({
    nominal: "",
    keterangan: "",
    is_lunas: false,
    oleh: user?.name || "",
    created_at: new Date().toISOString(),
    photoFiles: [],
    _isNew: true,
  });

  const emptyBiayaCategoryBucket = () => ({ existing: [], new: [] });
  const emptyBiayaBuckets = () => ({
    jalan: emptyBiayaCategoryBucket(),
    pengeluaran: emptyBiayaCategoryBucket(),
    reimbursment: emptyBiayaCategoryBucket(),
  });

  const flattenBiayaCategory = (bucket) => [
    ...(bucket?.existing || []),
    ...(bucket?.new || []),
  ];

  const [biayaBuckets, setBiayaBuckets] = useState(emptyBiayaBuckets());
  const hasHandledOpenBiayaFromQueryRef = useRef(false);
  const hasHandledProjekIdFromQueryRef = useRef(false);
  const pendingProjekIdFromQueryRef = useRef(null);
  const rowRefs = useRef({});
  const [highlightProjekId, setHighlightProjekId] = useState(null);

  useEffect(() => {
    fetchData({ showLoader: true });
    const key = `${currentDivisi}|${divisiUser}|${isArchiveContext}`;
    // Jangan reset ke halaman 1 pada mount pertama / kembali dari edit; hanya saat konteks daftar berubah.
    if (projekListDepsKeyRef.current !== null && projekListDepsKeyRef.current !== key) {
      setCurrentPage(1);
    }
    projekListDepsKeyRef.current = key;
  }, [currentDivisi, divisiUser, isArchiveContext]);

  useEffect(() => {
    const fetchSalesUsers = async () => {
      try {
        setSalesUsersLoading(true);
        const res = await api.get("/karyawan");
        const users = res.data?.data || res.data || [];
        const normalizeRoleName = (role) =>
          String(role || "")
            .toLowerCase()
            .trim()
            .replace(/[\s-]+/g, "_");
        // Karyawan Sales = staff divisi Sales, bukan akun monitoring (role user).
        const sales = users.filter((u) => {
          if (String(u?.divisi || "").toLowerCase() !== "sales") return false;
          if (normalizeRoleName(u?.role) === "user") return false;
          return true;
        });
        const inviteable = users.filter((u) => normalizeRoleName(u?.role) === "user");
        const byId = new Map();
        (users || []).forEach((u) => {
          const id = Number(u?.id);
          if (!Number.isNaN(id)) byId.set(id, u);
        });
        setUserByIdMap(byId);
        setSalesUsers(sales);
        setInviteUsers(inviteable);
      } catch (err) {
        console.error("Fetch sales users error:", err);
      } finally {
        setSalesUsersLoading(false);
      }
    };

    fetchSalesUsers();
  }, []);

  const salesDisplayName = (u) =>
    (u?.name || u?.email || `#${u?.id || ""}`).trim();
  const inviteDisplayName = (u) =>
    (u?.name || u?.email || `#${u?.id || ""}`).trim();

  /** Satu baris per orang: gabung token ID + nama yang sama; tandai Invite jika salah satu token invite */
  const buildKaryawanDropdownRows = (item) => {
    const inv = invitedUserSet(item);
    const tokens = karyawanProjectList(item);
    const resolvePersonLabel = (token) => {
      const s = String(token ?? "").trim();
      if (!s) return "";
      if (/^\d+$/.test(s)) {
        const u = userByIdMap.get(Number(s));
        if (u) return String(u.name || u.email || "").trim() || s;
      }
      return s;
    };
    const groups = new Map();
    for (const t of tokens) {
      const display = resolvePersonLabel(t);
      if (!display) continue;
      const k = display.toLowerCase();
      if (!groups.has(k)) groups.set(k, { display, tokens: [] });
      groups.get(k).tokens.push(t);
    }
    return Array.from(groups.values()).map((g) => ({
      display: g.display,
      isInvite: g.tokens.some((t) => inv.has(String(t).trim())),
    }));
  };

  const fetchData = async ({ showLoader = false } = {}) => {
    if (showLoader) setListLoading(true);
    try {
      const query = new URLSearchParams();
      if (role !== "super_admin" && divisiUser) {
        query.set("divisi", divisiUser);
      }
      query.set("archive", isArchiveContext ? "1" : "0");
      query.set("_ts", String(Date.now()));
      const params = query.toString();
      const res = await api.get(`/projek-kerja${params ? `?${params}` : ""}`, {
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      });
      console.log("API Response raw:", res.data);
      // Handle response dari API yang berformat {success: true, data: [...]}
      // Ambil hanya property 'data' dari response
      let data = res.data?.data;
      console.log("Parsed data:", data);
      // Pastikan data adalah array sebelum melakukan sort
      if (!Array.isArray(data)) {
        data = [];
      }
      console.log("Final data:", data);
      const sorted = [...data].sort((a, b) => b.id - a.id);
      console.log("Sorted data:", sorted);
      setDataList(sorted);
      // Jangan reset currentPage agar pagination tetap di halaman yang sama
      return sorted;
    } catch (err) {
      console.error("Fetch error:", err);
      setDataList([]);
      return [];
    } finally {
      setListLoading(false);
    }
  };

  const handleUnarchiveProject = async (item) => {
    if (!window.confirm("Batalkan archive dan kembalikan ke progres terakhir?")) return;
    try {
      await api.patch(`/projek-kerja/${item.id}/unarchive`);
      fetchData({ showLoader: true });
    } catch (err) {
      alert(err.response?.data?.message || "Gagal membatalkan archive");
    }
  };


  const handleChange = (e) => {
    setForm(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleKaryawanChange = (e) => {
    const val = e.target.value;
    setKaryawanInput(val);
  };

  const addSalesKaryawan = () => {
    const val = karyawanInput.trim();
    if (!val) return;

    const match = salesUsers.find(
      (u) => salesDisplayName(u).toLowerCase() === val.toLowerCase()
    );

    if (!match) {
      setSalesUserError("Pilih nama karyawan dari daftar Sales");
      return;
    }

    const exists = selectedSalesUsers.some(
      (u) => salesDisplayName(u).toLowerCase() === val.toLowerCase()
    );

    if (exists) {
      setSalesUserError("Karyawan ini sudah ditambahkan");
      return;
    }

    setSelectedSalesUsers((prev) => [...prev, match]);
    setKaryawanInput("");
    setSalesUserError("");
  };

  const removeSalesKaryawan = (karyawanName) => {
    setSelectedSalesUsers((prev) =>
      prev.filter((u) => salesDisplayName(u).toLowerCase() !== karyawanName.toLowerCase())
    );
  };

  const addInviteUser = () => {
    const val = inviteUserInput.trim();
    if (!val) return;

    const match = inviteUsers.find(
      (u) => inviteDisplayName(u).toLowerCase() === val.toLowerCase()
    );
    if (!match) {
      setInviteUserError("Pilih akun user dari daftar yang tersedia");
      return;
    }

    const exists = selectedInviteUsers.some((u) => Number(u.id) === Number(match.id));
    if (exists) {
      setInviteUserError("Akun user ini sudah ditambahkan");
      return;
    }

    setSelectedInviteUsers((prev) => [...prev, match]);
    setInviteUserInput("");
    setInviteUserError("");
  };

  const removeInviteUser = (userId) => {
    setSelectedInviteUsers((prev) => prev.filter((u) => Number(u.id) !== Number(userId)));
  };

  const getFinalInviteNamesForSubmit = () => {
    const selected = [...selectedInviteUsers];
    const pending = inviteUserInput.trim();
    if (pending) {
      const match = inviteUsers.find(
        (u) => inviteDisplayName(u).toLowerCase() === pending.toLowerCase()
      );
      if (match) {
        const exists = selected.some((u) => Number(u.id) === Number(match.id));
        if (!exists) selected.push(match);
      }
    }
    return selected
      .map((u) => inviteDisplayName(u))
      .filter((v) => String(v || "").trim() !== "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManageProject) {
      alert("Tidak ada akses");
      return;
    }

    if (selectedSalesUsers.length === 0) {
      alert("Pilih minimal 1 karyawan dari daftar akun Sales.");
      return;
    }

    const needsDivisi = role === "super_admin" || divisiUser === "Sales";
    if (needsDivisi && !form.divisi) {
      alert("Pilih divisi project terlebih dahulu.");
      return;
    }

    const karyawanNames = selectedSalesUsers.map(salesDisplayName).join(", ");
    const finalInviteNames = getFinalInviteNamesForSubmit();
    setLoading(true);
    try {
      const formData = new FormData();
      Object.entries({
        sender_divisi: currentDivisi || divisiUser || "",
        divisi:
          role === "super_admin"
            ? form.divisi
            : divisiUser === "Sales"
              ? form.divisi
              : divisiUser,
        jenis_pekerjaan: form.jenis_pekerjaan,
        karyawan: karyawanNames,
        alamat: form.alamat,
        status: form.status,
        start_date: form.start_date,
        problem_description: form.problem_description,
        barang_dibeli: form.barang_dibeli,
        file_folder_name: form.file_folder_name,
        photo_folder_name: form.photo_folder_name,
        invited_user_ids: finalInviteNames,
      }).forEach(([key, val]) => {
        if (Array.isArray(val)) {
          val.forEach((item) => formData.append(`${key}[]`, String(item)));
        } else {
          formData.append(key, val || "");
        }
      });

      const createRes = await api.post("/projek-kerja", formData);
      if (createRes?.data?.success === false) {
        throw new Error(createRes?.data?.message || "Gagal simpan data");
      }
      alert("Data berhasil disimpan");
      setForm(initialForm);
      setSelectedInviteUsers([]);
      setInviteUserInput("");
      setInviteUserError("");
      if (createRes?.data?.data) {
        setDataList((prev) => [createRes.data.data, ...prev].sort((a, b) => b.id - a.id));
      }
      fetchData({ showLoader: true });
    } catch (err) {
      console.error("Error response:", err.response?.data);
      const errorMsg = err.response?.data?.message ||
        (err.response?.data?.errors ? Object.values(err.response.data.errors).flat().join("\n") : null) ||
        "Gagal simpan data";
      alert(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Dibuat": return "bg-slate-100 text-slate-700 border-slate-300";
      case "Persiapan": return "bg-sky-100 text-sky-700 border-sky-300";
      case "Proses Pekerjaan": return "bg-indigo-100 text-indigo-700 border-indigo-300";
      case "Proses": return "bg-amber-100 text-amber-800 border-amber-300";
      case "Editing": return "bg-violet-100 text-violet-700 border-violet-300";
      case "Invoicing": return "bg-cyan-100 text-cyan-700 border-cyan-300";
      case "Selesai": return "bg-emerald-100 text-emerald-700 border-emerald-300";
      case "Terlambat": return "bg-rose-100 text-rose-700 border-rose-300";
      case "Barang sudah siap": return "bg-teal-100 text-teal-700 border-teal-300";
      default: return "bg-slate-100 text-slate-700 border-slate-300";
    }
  };

  const displayStatus = (status) => {
    const map = {
      Dibuat: "Created",
      Persiapan: "Preparation",
      "Proses Pekerjaan": "Work In Progress",
      Editing: "Editing",
      Invoicing: "Invoicing",
      Selesai: "Completed",
      Terlambat: "Delayed",
      Proses: "In Progress",
      "Barang sudah siap": "Items Ready",
    };
    if (language !== "en") return status;
    return map[status] || status;
  };

  const actionIconBtn =
    "inline-flex items-center justify-center rounded-lg p-2 transition";

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/projek-kerja/${id}/status`, { status });
      fetchData({ showLoader: true });
    } catch {
      alert("Gagal update status");
    }
  };

  const handleDelete = async (id) => {
    // Open confirmation modal instead of browser confirm
    const target = dataList.find((p) => Number(p?.id) === Number(id));
    setDeleteProjectTarget(target || { id });
    setShowDeleteProjectModal(true);
  };

  const confirmDeleteProject = async () => {
    if (!deleteProjectTarget?.id || deletingProject) return;
    setDeletingProject(true);
    try {
      await api.delete(`/projek-kerja/${deleteProjectTarget.id}`);
      setShowDeleteProjectModal(false);
      setDeleteProjectTarget(null);
      fetchData({ showLoader: true });
    } catch {
      alert("Gagal hapus data");
    } finally {
      setDeletingProject(false);
    }
  };

  const handleViewPhoto = (id) => {
    const base = role === "super_admin" ? "/super_admin" : role === "user" ? "/user" : "/admin";
    navigate(`${base}/projek-kerja/foto/${id}`);
  };

  const handleBeritaAcara = (id) => {
    navigate(`${basePath}/projek-kerja/berita-acara/${id}`);
  };

  const handleUpdateDesc = async () => {
    try {
      if (!canEditCurrentProject) {
        alert("Anda tidak punya akses untuk mengubah project ini.");
        return;
      }
      await api.patch(`/projek-kerja/${currentId}/deskripsi`, {
        problem_description: newDesc
      });
      setDescText(newDesc);
      setEditDesc(false);
      setShowDesc(false);
      fetchData({ showLoader: true });
    } catch (err) {
      console.log(err.response);
      alert("Gagal update deskripsi");
    }
  };

  const handleUpdateBarang = async () => {
    if (!currentId) return;
    try {
      if (!canEditCurrentProject) {
        alert("Anda tidak punya akses untuk mengubah project ini.");
        return;
      }
      const item = dataList.find(i => i.id === currentId);
      if (!item) return;

      const formData = new FormData();
      formData.append('_method', 'PUT');
      formData.append('divisi', item.divisi);
      formData.append('jenis_pekerjaan', item.jenis_pekerjaan);
      formData.append('karyawan', item.karyawan);
      formData.append('alamat', item.alamat);
      formData.append('status', item.status);
      formData.append('start_date', item.start_date.split('T')[0]);
      formData.append('problem_description', item.problem_description);
      formData.append('barang_dibeli', newBarang);

      await api.post(`/projek-kerja/${currentId}`, formData);

      setBarangText(newBarang);
      setEditBarang(false);
      setShowBarangModal(false);
      fetchData({ showLoader: true });
    } catch (err) {
      console.error("Update barang error:", err.response?.data || err.message);
      alert("Gagal update barang: " + (err.response?.data?.message || err.message));
    }
  };

  const openTimelineModal = (item) => {
    setSelectedItem(item);
    setNewStatus(item.status);
    setShowTimelineModal(true);
  };

  const goToEditProjectPage = (item) => {
    try {
      sessionStorage.setItem(
        projekKerjaPaginationStorageKey(location.pathname),
        String(currentPage)
      );
    } catch (_) {
      /* ignore */
    }
    navigate(`${basePath}/projek-kerja/edit/${item.id}`);
  };

  const formatRupiah = (amount) => {
    const value = Number(amount || 0);
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value);
  };

  const normalizeBiayaRows = (arr, { placeholderIfEmpty = true } = {}) => {
    if (!Array.isArray(arr) || arr.length === 0) {
      return placeholderIfEmpty ? [emptyBiayaRow()] : [];
    }
    const result = arr.map((r) => ({
      nominal: nominalApiToInput(r.nominal),
      keterangan: r.keterangan ?? "",
      is_lunas: Boolean(r.is_lunas),
      oleh: r.oleh ?? "",
      created_at: r.created_at ?? new Date().toISOString(),
      lunas_at: r.lunas_at ?? null,
      lunas_group_id: r.lunas_group_id ?? null,
      photoFiles: [],
      photoPaths: r.photo_paths ?? [],
      photoItems: buildPhotoItemsFromApi(r),
      _isNew: false,
    }));
    return result;
  };

  const biayaOlehLower = (r) => String(r?.oleh || "").trim().toLowerCase();
  const currentUserOlehLower = () => String(user?.name || "").trim().toLowerCase();

  const isMeaningfulBiayaRow = (r) =>
    parseRibuanId(r?.nominal) > 0 ||
    String(r?.keterangan || "").trim() !== "" ||
    (Array.isArray(r?.photoFiles) && r.photoFiles.length > 0) ||
    (Array.isArray(r?.photoPaths) && r.photoPaths.length > 0);

  /** Non–super admin: hanya baris milik pengguna login (match `oleh` dengan nama user). Super admin: semua baris. */
  const filterBiayaRowsForCurrentUserOnly = (rows) => {
    if (role === "super_admin") return Array.isArray(rows) ? rows : [];
    const me = currentUserOlehLower();
    return (Array.isArray(rows) ? rows : []).filter((r) => biayaOlehLower(r) === me);
  };

  /** State modal: super admin = semua baris; lainnya = hanya baris atas nama user. */
  const normalizeBiayaRowsForModalOpen = (arr) => {
    if (role === "super_admin") return normalizeBiayaRows(arr, { placeholderIfEmpty: false });
    const mine = filterBiayaRowsForCurrentUserOnly(Array.isArray(arr) ? arr : []);
    return mine.length ? normalizeBiayaRows(mine, { placeholderIfEmpty: false }) : [];
  };

  const loadBiayaBucketsFromProjek = (projek) => ({
    jalan: { existing: normalizeBiayaRowsForModalOpen(projek?.biaya_jalan_items), new: [] },
    pengeluaran: { existing: normalizeBiayaRowsForModalOpen(projek?.biaya_pengeluaran_items), new: [] },
    reimbursment: { existing: normalizeBiayaRowsForModalOpen(projek?.biaya_reimbursment_items), new: [] },
  });

  /**
   * Gabungkan baris existing (edit) + baris baru (+) dengan data server.
   * Baris di bucket `new` selalu dianggap entri baru; bucket `existing` dicocokkan lewat created_at.
   */
  const mergeBiayaCategoryForSave = (baseItem, buckets, key, fieldName) => {
    const raw = baseItem?.[fieldName];
    const serverRows =
      Array.isArray(raw) && raw.length > 0 ? normalizeBiayaRows(raw, { placeholderIfEmpty: false }) : [];
    const bucket = buckets[key] || emptyBiayaCategoryBucket();
    const existingEditRows = (bucket.existing || []).filter(isMeaningfulBiayaRow);
    const newEditRows = (bucket.new || []).filter(isMeaningfulBiayaRow);
    const isSuperAdmin = role === "super_admin";
    const me = currentUserOlehLower();
    const usedCreatedAt = new Set();
    const out = [];

    const findExistingEditMatch = (serverRow) => {
      const serverCa = String(serverRow.created_at || "").trim();
      if (!serverCa) return null;
      return (
        existingEditRows.find(
          (e) => String(e.created_at || "").trim() === serverCa && !usedCreatedAt.has(serverCa),
        ) || null
      );
    };

    const pushMergedRow = (serverRow, rep) => {
      const serverCa = String(serverRow.created_at || "").trim();
      if (serverCa) usedCreatedAt.add(serverCa);

      const lunasMeta = {
        lunas_at: serverRow.lunas_at ?? rep.lunas_at ?? null,
        lunas_group_id: serverRow.lunas_group_id ?? rep.lunas_group_id ?? null,
      };

      if (Boolean(serverRow.is_lunas)) {
        out.push({
          ...rep,
          nominal: serverRow.nominal,
          is_lunas: true,
          oleh: serverRow.oleh || rep.oleh || user?.name || "",
          created_at: serverRow.created_at || rep.created_at,
          ...lunasMeta,
          photoPaths: serverRow.photoPaths ?? rep.photoPaths ?? [],
          photoFiles: rep.photoFiles || [],
        });
        return;
      }

      out.push({
        ...rep,
        is_lunas: Boolean(rep.is_lunas),
        oleh: serverRow.oleh || rep.oleh || user?.name || "",
        created_at: serverRow.created_at || rep.created_at,
        ...(Boolean(rep.is_lunas) ? lunasMeta : { lunas_at: null, lunas_group_id: null }),
        photoPaths: rep.photoPaths ?? serverRow.photoPaths ?? [],
        photoFiles: rep.photoFiles || [],
      });
    };

    const reserveCreatedAt = (createdAt) => {
      const ca = String(createdAt || "").trim();
      if (!ca || usedCreatedAt.has(ca)) return false;
      usedCreatedAt.add(ca);
      return true;
    };

    for (const row of serverRows) {
      if (!isSuperAdmin && biayaOlehLower(row) !== me) {
        if (!reserveCreatedAt(row.created_at)) continue;
        out.push(row);
        continue;
      }

      const serverCa = String(row.created_at || "").trim();
      if (serverCa && usedCreatedAt.has(serverCa)) continue;

      const rep = findExistingEditMatch(row);
      if (rep) {
        pushMergedRow(row, rep);
        continue;
      }

      // Baris server yang tidak ada di form tetap dipertahankan (hindari hilang saat simpan).
      if (isSuperAdmin || Boolean(row.is_lunas)) {
        if (!reserveCreatedAt(row.created_at)) continue;
        out.push(row);
      }
    }

    for (const rep of newEditRows) {
      const ca = String(rep.created_at || "").trim();
      if (ca && usedCreatedAt.has(ca)) continue;
      if (ca) usedCreatedAt.add(ca);
      out.push({
        ...rep,
        oleh: rep.oleh || user?.name || "",
        photoFiles: rep.photoFiles || [],
        _isNew: true,
      });
    }

    return out;
  };

  const applyProjekBiayaToModal = (projek) => {
    if (!projek?.id) return;
    setDataList((prev) =>
      (Array.isArray(prev) ? prev : []).map((p) =>
        p.id === projek.id ? { ...p, ...projek } : p,
      ),
    );
    setBiayaBuckets(loadBiayaBucketsFromProjek(projek));
  };

  const buildBiayaPayloadForSave = (baseItem) => ({
    jalan: mergeBiayaCategoryForSave(baseItem, biayaBuckets, "jalan", "biaya_jalan_items"),
    pengeluaran: mergeBiayaCategoryForSave(baseItem, biayaBuckets, "pengeluaran", "biaya_pengeluaran_items"),
    reimbursment: mergeBiayaCategoryForSave(baseItem, biayaBuckets, "reimbursment", "biaya_reimbursment_items"),
  });

  const biayaDuplicateOpts = {
    parseNominal: (v) => Number(v) || parseRibuanId(v) || 0,
    formatRupiah,
  };

  const sumBiayaRows = (rows) =>
    rows.reduce((acc, r) => acc + parseRibuanId(r.nominal), 0);

  const sumBiayaBucket = (bucket) => sumBiayaRows(flattenBiayaCategory(bucket));

  /** Baris biaya yang tampil di modal, dengan index asli & filter lunas (untuk layout dashboard) */
  const filterDisplayedBiayaByLunas = (rows, wantLunas, projectMarkedLunas = false) =>
    rows
      .map((r, idx) => ({ ...r, __idx: idx }))
      .filter((r) => {
        const effectivePaid = Boolean(projectMarkedLunas) || Boolean(r.is_lunas);
        return (
          effectivePaid === wantLunas &&
          (parseRibuanId(r.nominal) > 0 || (r.keterangan && String(r.keterangan).trim() !== ""))
        );
      });

  const sumNominalRows = (rowsWithIdx) =>
    rowsWithIdx.reduce((acc, r) => acc + parseRibuanId(r.nominal), 0);

  const biayaToPayload = (rows) => {
    const result = rows.map((r) => {
      const payload = {
        nominal: parseRibuanId(r.nominal),
        keterangan: (r.keterangan || "").trim(),
        is_lunas: Boolean(r.is_lunas),
        oleh: (r.oleh || user?.name || "").trim(),
        created_at: r.created_at || new Date().toISOString(),
        photo_paths: r.photoPaths || [],
      };
      if (r.lunas_at) payload.lunas_at = r.lunas_at;
      if (r.lunas_group_id) payload.lunas_group_id = r.lunas_group_id;
      return payload;
    });
    return result;
  };

  const validateBiayaPayloadForDuplicates = (payloadBiaya) => {
    assertNoDuplicateBiayaItems(biayaToPayload(payloadBiaya.jalan || []), "Biaya Jalan", biayaDuplicateOpts);
    assertNoDuplicateBiayaItems(biayaToPayload(payloadBiaya.pengeluaran || []), "Biaya Pengeluaran", biayaDuplicateOpts);
    assertNoDuplicateBiayaItems(biayaToPayload(payloadBiaya.reimbursment || []), "Biaya Reimbursment", biayaDuplicateOpts);
  };

  const openUangModal = (item) => {
    setCurrentId(item.id);
    setBiayaBuckets(loadBiayaBucketsFromProjek(item));
    setEditUang(false);
    setShowUangModal(true);
  };

  useEffect(() => {
    if (isUserRole) return;
    const params = new URLSearchParams(location.search);
    const openBiayaId = Number(params.get("open_biaya") || 0);
    if (!openBiayaId || hasHandledOpenBiayaFromQueryRef.current) return;

    const matched = dataList.find((item) => Number(item?.id) === openBiayaId);
    if (!matched) return;

    hasHandledOpenBiayaFromQueryRef.current = true;
    openUangModal(matched);
    params.delete("open_biaya");
    const nextQuery = params.toString();
    navigate(`${location.pathname}${nextQuery ? `?${nextQuery}` : ""}`, { replace: true });
  }, [location.search, location.pathname, dataList, navigate, isUserRole]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const projekIdParam = params.get("projek_id");
    if (!projekIdParam) {
      hasHandledProjekIdFromQueryRef.current = false;
      pendingProjekIdFromQueryRef.current = null;
      return;
    }
    const projekId = Number(projekIdParam);
    if (!projekId || hasHandledProjekIdFromQueryRef.current) return;
    if (!dataList.length) {
      pendingProjekIdFromQueryRef.current = projekId;
      return;
    }

    const matched = dataList.find((item) => Number(item?.id) === projekId);
    if (!matched) return;

    hasHandledProjekIdFromQueryRef.current = true;
    pendingProjekIdFromQueryRef.current = null;
    setHighlightProjekId(projekId);

    params.delete("projek_id");
    const nextQuery = params.toString();
    navigate(`${location.pathname}${nextQuery ? `?${nextQuery}` : ""}`, { replace: true });
  }, [location.search, location.pathname, dataList, navigate]);

  const itemMatchesSearch = (item, term) => {
    if (!term) return true;
    const t = term.toLowerCase().trim();
    return (
      item.divisi?.toLowerCase().includes(t) ||
      item.jenis_pekerjaan?.toLowerCase().includes(t) ||
      item.karyawan?.toLowerCase().includes(t) ||
      item.alamat?.toLowerCase().includes(t) ||
      item.status?.toLowerCase().includes(t) ||
      String(item.report_no || "").toLowerCase().includes(t) ||
      (item.barang_dibeli && item.barang_dibeli.toLowerCase().includes(t))
    );
  };

  const filteredData = useMemo(() => {
    return dataList.filter((item) => {
      if (role === "super_admin") {
        if (isArchiveContext && !item.is_archived) {
          return false;
        }
        if (isSelesaiContext && String(item.status || "").trim().toLowerCase() !== "selesai") {
          return false;
        }
        if (currentDivisi && !projectRelatedToDivisi(item, currentDivisi)) {
          return false;
        }
      }
      return itemMatchesSearch(item, searchTerm);
    });
  }, [
    dataList,
    role,
    isArchiveContext,
    isSelesaiContext,
    currentDivisi,
    searchTerm,
  ]);

  useEffect(() => {
    if (!highlightProjekId || !dataList.length) return;

    const matched = dataList.find((item) => Number(item.id) === highlightProjekId);
    if (!matched) return;

    if (searchTerm && !itemMatchesSearch(matched, searchTerm)) {
      setSearchTerm("");
      return;
    }

    const indexInFiltered = filteredData.findIndex(
      (item) => Number(item.id) === highlightProjekId
    );
    if (indexInFiltered < 0) return;

    const page = Math.floor(indexInFiltered / itemsPerPage) + 1;
    setCurrentPage((cp) => (cp === page ? cp : page));

    const timer = window.setTimeout(() => {
      rowRefs.current[highlightProjekId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 200);

    const clearTimer = window.setTimeout(() => {
      setHighlightProjekId(null);
    }, 8000);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightProjekId, filteredData, searchTerm, dataList, itemsPerPage]);

  const addBiayaRow = (key) => {
    setBiayaBuckets((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        new: [emptyBiayaRow(), ...(prev[key]?.new || [])],
      },
    }));
  };

  const removeBiayaRow = (key, section, index) => {
    setDeleteBiayaRowAction({ key, section, index });
    setShowDeleteBiayaRowModal(true);
  };

  const executeDeleteBiayaRow = () => {
    if (!deleteBiayaRowAction) return;
    const { key, section, index } = deleteBiayaRowAction;

    setBiayaBuckets((prev) => {
      const nextSection = [...(prev[key]?.[section] || [])];
      nextSection.splice(index, 1);
      return {
        ...prev,
        [key]: { ...prev[key], [section]: nextSection },
      };
    });

    setShowDeleteBiayaRowModal(false);
    setDeleteBiayaRowAction(null);
  };

  const handlePhotoSelection = async (kategori, section, rowIndex, fileList) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;

    const key = `${kategori}_${section}_${rowIndex}`;
    setCompressingPhotoKey(key);
    try {
      const compressed = await Promise.all(
        files.map((file) => compressImage(file, 1280, 1280, 0.6))
      );
      setBiayaBuckets((prev) => {
        const nextSection = [...(prev[kategori]?.[section] || [])];
        nextSection[rowIndex] = { ...nextSection[rowIndex], photoFiles: compressed };
        return {
          ...prev,
          [kategori]: { ...prev[kategori], [section]: nextSection },
        };
      });
    } catch (err) {
      console.error("Gagal kompres foto:", err);
      alert("Gagal kompres foto. Silakan coba lagi.");
    } finally {
      setCompressingPhotoKey((current) => (current === key ? null : current));
    }
  };

  const handleRemovePhoto = (kategori, section, rowIndex, fileIndex) => {
    setBiayaBuckets((prev) => {
      const nextSection = [...(prev[kategori]?.[section] || [])];
      const row = { ...nextSection[rowIndex] };
      const newPhotoFiles = [...(row.photoFiles || [])];
      newPhotoFiles.splice(fileIndex, 1);
      row.photoFiles = newPhotoFiles;
      nextSection[rowIndex] = row;
      return {
        ...prev,
        [kategori]: { ...prev[kategori], [section]: nextSection },
      };
    });
  };

  const updateBiayaCell = (key, section, index, field, value) => {
    setBiayaBuckets((prev) => {
      const nextSection = [...(prev[key]?.[section] || [])];
      nextSection[index] = { ...nextSection[index], [field]: value };
      return {
        ...prev,
        [key]: { ...prev[key], [section]: nextSection },
      };
    });
  };

  const handleUpdateUang = async () => {
    if (!currentId) return;
    if (isSavingBiaya) return; // Cegah submit ganda (double-click) yang bisa menyimpan data dobel.
    const item = dataList.find(i => i.id === currentId);
    if (!item) return;
    if (!canEditCurrentBiayaProject) {
      alert("Anda tidak punya akses untuk mengubah project ini.");
      return;
    }

    const payloadBiaya = buildBiayaPayloadForSave(item);

    try {
      validateBiayaPayloadForDuplicates(payloadBiaya);
    } catch (err) {
      alert(err?.message || "Terdapat biaya duplikat. Periksa nominal dan keterangan.");
      return;
    }

    setIsSavingBiaya(true);
    try {
      let savedProjek = null;
      // Cek apakah ada foto yang perlu diupload
      const hasPhotos = payloadBiaya.pengeluaran.some(r => r.photoFiles?.length > 0) ||
        payloadBiaya.reimbursment.some(r => r.photoFiles?.length > 0);

      if (hasPhotos) {
        // Gunakan FormData untuk upload foto
        const fd = new FormData();
        // Multipart untuk PATCH sering tidak terbaca di PHP.
        // Kirim sebagai POST + method spoofing agar Laravel tetap memproses sebagai PATCH.
        fd.append("_method", "PATCH");

        // Validasi minimal 1 baris valid per kategori
        const jalanValid = payloadBiaya.jalan.some(r => parseRibuanId(r.nominal) > 0 || (r.keterangan && String(r.keterangan).trim() !== ""));
        const pengeluaranValid = payloadBiaya.pengeluaran.some(r => parseRibuanId(r.nominal) > 0 || (r.keterangan && String(r.keterangan).trim() !== "") || (r.photoFiles?.length > 0));
        const reimbursmentValid = payloadBiaya.reimbursment.some(r => parseRibuanId(r.nominal) > 0 || (r.keterangan && String(r.keterangan).trim() !== "") || (r.photoFiles?.length > 0));

        if (!jalanValid && !pengeluaranValid && !reimbursmentValid) {
          alert("Minimal ada satu data biaya yang valid (nominal > 0 atau keterangan tidak kosong atau ada foto).");
          return;
        }

        // Satu field JSON agar tidak membengkak (hindari max_input_vars PHP saat banyak foto/barisan).
        fd.append(
          "biaya_json",
          JSON.stringify({
            biaya_jalan_items: biayaToPayload(payloadBiaya.jalan),
            biaya_pengeluaran_items: biayaToPayload(payloadBiaya.pengeluaran),
            biaya_reimbursment_items: biayaToPayload(payloadBiaya.reimbursment),
          }),
        );

        // Tambah foto untuk setiap baris pengeluaran
        payloadBiaya.pengeluaran.forEach((row, idx) => {
          if (row.photoFiles?.length > 0) {
            row.photoFiles.forEach((file, fileIdx) => {
              fd.append(`pengeluaran_photos[${idx}][${fileIdx}]`, file);
            });
          }
        });

        // Tambah foto untuk setiap baris reimbursment
        payloadBiaya.reimbursment.forEach((row, idx) => {
          if (row.photoFiles?.length > 0) {
            row.photoFiles.forEach((file, fileIdx) => {
              fd.append(`reimbursment_photos[${idx}][${fileIdx}]`, file);
            });
          }
        });

        const saveRes = await api.post(`/projek-kerja/${currentId}/uang`, fd);
        savedProjek = saveRes.data?.data;
      } else {
        // Tanpa foto, kirim JSON biasa
        const saveRes = await api.patch(`/projek-kerja/${currentId}/uang`, {
          biaya_jalan_items: biayaToPayload(payloadBiaya.jalan),
          biaya_pengeluaran_items: biayaToPayload(payloadBiaya.pengeluaran),
          biaya_reimbursment_items: biayaToPayload(payloadBiaya.reimbursment),
        });
        savedProjek = saveRes.data?.data;
      }

      const freshList = await fetchData();
      setEditUang(false);
      if (savedProjek && Number(savedProjek.id) === Number(currentId)) {
        applyProjekBiayaToModal(savedProjek);
      } else {
        const updated = (Array.isArray(freshList) ? freshList : []).find((i) => i.id === currentId);
        if (updated) applyProjekBiayaToModal(updated);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (err.response?.data?.errors
          ? Object.values(err.response.data.errors).flat().join("\n")
          : null) ||
        "Gagal menyimpan data biaya";
      alert(msg);
    } finally {
      setIsSavingBiaya(false);
    }
  };

  const handleExportBiaya = async () => {
    if (!currentId) return;
    try {
      const res = await api.get(`/projek-kerja/${currentId}/export-biaya`, {
        responseType: "blob",
      });
      const dispo = res.headers["content-disposition"];
      let filename = `biaya-projek-${currentId}.csv`;
      if (dispo && dispo.includes("filename=")) {
        const m = dispo.match(/filename="?([^";]+)"?/i);
        if (m) filename = m[1];
      }
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("Gagal mengunduh file");
    }
  };

  const handleSetLunas = (item, nextLunas) => {
    if (role !== "super_admin") return;

    const newStatus = nextLunas;
    const statusText = newStatus ? "Lunas" : "Belum Lunas";

    setLunasConfirmAction({
      type: "project",
      item,
      newStatus,
      statusText,
    });
    setShowLunasConfirmModal(true);
  };

  const handleConfirmProjectLunas = async () => {
    if (!lunasConfirmAction) return;
    const { item, newStatus } = lunasConfirmAction;

    try {
      await api.patch(`/projek-kerja/${item.id}/lunas`, { is_lunas: newStatus });

      // Optimistic local update agar tombol Edit langsung hilang/muncul
      setDataList((prev) =>
        (Array.isArray(prev) ? prev : []).map((p) => {
          if (p?.id !== item.id) return p;
          const syncRows = (rows) =>
            Array.isArray(rows)
              ? rows.map((r) => (r && typeof r === "object" ? { ...r, is_lunas: newStatus ? true : Boolean(r.is_lunas) } : r))
              : rows;
          return {
            ...p,
            is_lunas: newStatus,
            lunas_at: newStatus ? new Date().toISOString() : null,
            biaya_jalan_items: newStatus ? syncRows(p.biaya_jalan_items) : p.biaya_jalan_items,
            biaya_pengeluaran_items: newStatus ? syncRows(p.biaya_pengeluaran_items) : p.biaya_pengeluaran_items,
            biaya_reimbursment_items: newStatus ? syncRows(p.biaya_reimbursment_items) : p.biaya_reimbursment_items,
          };
        })
      );

      if (currentId === item.id) {
        setEditUang(false);
      }

      // Sinkronisasi dengan server di belakang layar
      await fetchData();
    } catch (err) {
      const msg = err.response?.data?.message || "Gagal update status lunas";
      alert(msg);
    } finally {
      setShowLunasConfirmModal(false);
      setLunasConfirmAction(null);
    }
  };

  const handleToggleItemLunas = async (kategoriKey, index) => {
    if (role !== "super_admin" || !currentId) return;
    const item = dataList.find((i) => i.id === currentId);
    if (!item) return;

    const mapKey = {
      jalan: "biaya_jalan_items",
      pengeluaran: "biaya_pengeluaran_items",
      reimbursment: "biaya_reimbursment_items",
    };
    const field = mapKey[kategoriKey];
    const serverRows = item[field];
    if (!field || !Array.isArray(serverRows) || !serverRows[index]) return;

    const row = serverRows[index];
    const newStatus = !Boolean(row.is_lunas);
    const statusText = newStatus ? "Lunas" : "Belum Lunas";

    setLunasConfirmAction({
      type: "item",
      kategoriKey,
      index,
      newStatus,
      statusText,
      nominal: Number(row.nominal) || 0,
      keterangan: String(row.keterangan || ""),
    });
    setShowLunasConfirmModal(true);
  };

  const createLunasGroupId = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `grp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  };

  const handleConfirmItemLunas = async () => {
    if (!lunasConfirmAction || lunasConfirmProcessing) return;
    const { kategoriKey, index, newStatus } = lunasConfirmAction;

    setLunasConfirmProcessing(true);
    const lunasGroupId = newStatus ? createLunasGroupId() : null;
    setBiayaBuckets((prev) => ({
      ...prev,
      [kategoriKey]: {
        ...prev[kategoriKey],
        existing: (prev[kategoriKey]?.existing || []).map((r, i) =>
          i === index
            ? {
              ...r,
              is_lunas: newStatus,
              ...(newStatus
                ? { lunas_at: new Date().toISOString(), lunas_group_id: lunasGroupId }
                : { lunas_at: null, lunas_group_id: null }),
            }
            : r
        ),
      },
    }));

    try {
      await api.patch(`/projek-kerja/${currentId}/biaya-item-lunas`, {
        kategori: kategoriKey,
        item_index: index,
        is_lunas: newStatus,
        ...(lunasGroupId ? { lunas_group_id: lunasGroupId } : {}),
      });
      const freshList = await fetchData();
      const updated = (Array.isArray(freshList) ? freshList : []).find((i) => i.id === currentId);
      if (updated) applyProjekBiayaToModal(updated);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Gagal update lunas per item";
      alert(msg);
      const item = dataList.find((i) => i.id === currentId);
      if (item) applyProjekBiayaToModal(item);
    } finally {
      setShowLunasConfirmModal(false);
      setLunasConfirmAction(null);
      setLunasConfirmProcessing(false);
    }
  };

  const handleCancelLunasConfirm = () => {
    setShowLunasConfirmModal(false);
    setLunasConfirmAction(null);
  };

  const handleSaveStatus = async () => {
    if (!selectedItem) return;
    if (!canEditTimelineProject) {
      alert("Anda tidak punya akses untuk mengubah project ini.");
      return;
    }
    await handleStatusChange(selectedItem.id, newStatus);
    setShowTimelineModal(false);
  };

  const renderTimelineStep = (label, isActive, date, isLast = false) => {
    return (
      <div className="flex items-start gap-3 relative">
        <div className="flex flex-col items-center">
          <div className={`w-5 h-5 rounded-full border-2 ${isActive ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`} />
          {!isLast && <div className="w-0.5 h-10 bg-gray-300 my-1" />}
        </div>
        <div className="pb-4">
          <p className={`font-medium ${isActive ? 'text-blue-600' : 'text-gray-500'}`}>{label}</p>
          {date && <p className="text-xs text-gray-400">{date}</p>}
        </div>
      </div>
    );
  };

  const renderStatusHistoryTimeline = (item) => {
    const history = item.status_history || [];
    const statusOrder = ["Dibuat", "Persiapan", "Proses Pekerjaan", "Editing", "Invoicing", "Selesai"];

    if (history.length === 0) {
      return (
        <div className="text-center py-4 text-gray-500 text-sm">
          Belum ada riwayat status
        </div>
      );
    }

    return (
      <div className="ml-2">
        {history.map((entry, index) => {
          const isLast = index === history.length - 1;
          const isCurrentStatus = entry.status === item.status;
          const dateStr = new Date(entry.updated_at).toLocaleString("id-ID", {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });

          return (
            <div key={index} className="flex items-start gap-3 relative">
              <div className="flex flex-col items-center">
                <div className={`w-5 h-5 rounded-full border-2 ${isCurrentStatus ? 'bg-blue-600 border-blue-600' : 'bg-green-100 border-green-400'}`} />
                {!isLast && <div className="w-0.5 h-10 bg-gray-300 my-1" />}
              </div>
              <div className="pb-4">
                <p className={`font-medium ${isCurrentStatus ? 'text-blue-600' : 'text-gray-700'}`}>
                  {entry.status}
                  {isCurrentStatus && <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Sedang berjalan</span>}
                </p>
                <p className="text-xs text-gray-400">{dateStr}</p>
                {entry.updated_by && (
                  <p className="text-xs text-gray-500 mt-1">
                    Oleh: <span className="font-medium">{entry.updated_by}</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  /**
   * Super admin:
   * - di konteks /seles atau /selesai: hanya status selesai
   * - di halaman projek biasa: tampilkan semua status
   */
  // Pagination logic
  const totalItems = filteredData.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  useEffect(() => {
    if (totalItems === 0) return;
    const tp = Math.max(1, Math.ceil(totalItems / itemsPerPage) || 1);
    setCurrentPage((cp) => (cp > tp ? tp : cp));
  }, [totalItems, itemsPerPage]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);

  const currentProject = dataList.find((i) => i.id === currentId);
  const canEditCurrentProject = canEditProjectByDivisi(currentProject?.divisi);
  const canEditCurrentBiayaProject = canEditBiayaAction(currentProject);
  const canEditTimelineProject = canEditProjectByDivisi(selectedItem?.divisi);

  const restrictedInvitedBiayaView =
    showUangModal &&
    Boolean(
      currentProject && isInviteeOnProject(currentProject) && !canEditCurrentBiayaProject
    );

  const rowsForProjekBiayaModal = (rows) => filterBiayaRowsForCurrentUserOnly(rows);

  const renderBiayaEditRow = (colKey, section, idx, row) => {
    const isNewRow = section === "new";
    const barisLunas = Boolean(row.is_lunas);
    const bolehEditNominal = !barisLunas;
    const bolehEditKeterangan = true;
    const bolehHapus = isNewRow || !barisLunas || role === "super_admin";
    const compressKey = `${colKey}_${section}_${idx}`;

    return (
      <div
        key={`${colKey}-${section}-${idx}-${row.created_at || "row"}`}
        className={`rounded-lg border p-2 space-y-2 ${isNewRow
            ? "border-dashed border-emerald-400/80 bg-emerald-50/40"
            : barisLunas
              ? "border-amber-200/80 bg-amber-50/30"
              : "border-gray-200 bg-white"
          }`}
      >
        {isNewRow ? (
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            {tr("Baris baru", "New row")}
          </p>
        ) : null}
        {!isNewRow && row.oleh ? (
          <p className="text-[10px] text-gray-500">
            {tr("Oleh", "By")}: <span className="font-medium">{row.oleh}</span>
            {row.created_at &&
              (() => {
                const d = new Date(row.created_at);
                if (!Number.isNaN(d.getTime())) {
                  const dateStr = d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });
                  return `, ${dateStr}`;
                }
                return "";
              })()}
          </p>
        ) : null}
        {!isNewRow && barisLunas ? (
          <p className="text-[10px] text-amber-800 font-medium">
            {tr("Sudah lunas", "Already paid")}
            {tr(" — nominal dikunci, keterangan masih bisa diubah", " — amount is locked, description can still be edited")}
            {role === "super_admin" ? tr("; hanya super admin bisa hapus baris ini", "; only super admin can delete this row") : ""}
          </p>
        ) : null}
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={row.nominal}
            onChange={(e) =>
              updateBiayaCell(colKey, section, idx, "nominal", formatRibuanId(digitsOnly(e.target.value)))
            }
            readOnly={!bolehEditNominal}
            disabled={!bolehEditNominal}
            className={`border w-full p-2 rounded-lg text-sm ${!bolehEditNominal ? "bg-gray-100 text-gray-600 cursor-not-allowed" : ""}`}
            placeholder={tr("Biaya", "Amount")}
          />
          {bolehHapus ? (
            <button
              type="button"
              onClick={() => removeBiayaRow(colKey, section, idx)}
              className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 shrink-0"
              title={tr("Hapus baris", "Delete row")}
            >
              <Trash2 size={16} />
            </button>
          ) : (
            <span className="p-2 shrink-0 text-[10px] text-gray-400 w-10 text-center" title={tr("Tidak bisa dihapus", "Cannot be deleted")}>
              —
            </span>
          )}
        </div>
        <input
          type="text"
          value={row.keterangan}
          onChange={(e) => updateBiayaCell(colKey, section, idx, "keterangan", e.target.value)}
          readOnly={!bolehEditKeterangan}
          disabled={!bolehEditKeterangan}
          className={`border w-full p-2 rounded-lg text-sm ${!bolehEditKeterangan ? "bg-gray-100 text-gray-600 cursor-not-allowed" : ""}`}
          placeholder={tr("Keterangan", "Description")}
        />
        {(colKey === "pengeluaran" || colKey === "reimbursment") && (
          <div className="mt-2">
            <label className="block text-xs text-gray-600 mb-1">{tr("Upload Foto", "Upload Photo")}</label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={(e) => handlePhotoSelection(colKey, section, idx, e.target.files)}
              disabled={!bolehEditKeterangan}
              className="w-full text-xs border rounded-lg p-1.5 bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            <p className="text-[10px] text-gray-500 mt-1">
              {tr("Foto akan otomatis dikompres sebelum disimpan.", "Photos will be automatically compressed before saving.")}
            </p>
            {compressingPhotoKey === compressKey ? (
              <p className="text-[11px] text-blue-600 mt-1">{tr("Sedang kompres foto...", "Compressing photos...")}</p>
            ) : null}
            {row.photoFiles?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {row.photoFiles.map((file, fileIdx) => (
                  <div key={fileIdx} className="relative inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 border border-blue-200">
                    <span className="text-[10px] text-blue-700 truncate max-w-[100px]">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(colKey, section, idx, fileIdx)}
                      className="text-red-500 hover:text-red-700"
                      disabled={!bolehEditKeterangan}
                      title={tr("Hapus foto", "Delete photo")}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {!isNewRow && row.photoPaths && row.photoPaths.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="text-[11px] text-gray-500 w-full">{tr("Foto tersimpan:", "Saved photos:")}</span>
                {(row.photoItems?.length ? row.photoItems : row.photoPaths.map((path) => ({ path, uploadedAt: row.created_at }))).map((photo, photoIdx) => (
                  <button
                    key={photoIdx}
                    type="button"
                    onClick={() =>
                      setBiayaPhotoPreview({
                        url: storagePhotoUrl(photo.path),
                        uploadedAt: photo.uploadedAt || row.created_at,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-[10px] border border-green-200 hover:bg-green-100"
                    title={tr("Klik untuk lihat foto", "Click to view photo")}
                  >
                    {tr("Foto", "Photo")} {photoIdx + 1}
                    <Eye size={10} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  return (
    <div className="w-full max-w-full space-y-6 sm:space-y-8">

      {/* ================= FORM ================= */}
      {!isArchiveContext && canManageProject && (role === "super_admin" || divisiUser === "Sales") && (
        <DashboardSurface className="min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mb-6 flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/15 to-indigo-500/10 ring-1 ring-blue-500/20">
                <Briefcase size={22} className="text-blue-700" />
              </div>
              <DashboardSectionHeading
                className="!mb-0"
                title={tr("Tambah Projek Kerja", "Add Work Project")}
                subtitle={tr("Tambahkan data projek kerja baru ke dalam sistem", "Add new work project data into the system")}
              />
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="relative grid min-w-0 grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0"
            encType="multipart/form-data"
          >
            {loading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/80 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-2 text-indigo-700">
                  <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-indigo-200 border-t-indigo-600" />
                  <p className="text-sm font-medium">{tr("Menyimpan...", "Saving...")}</p>
                </div>
              </div>
            )}
            {role === "super_admin" || divisiUser === "Sales" ? (
              selectedSalesUsers.length === 0 ? (
                <input
                  disabled
                  value={tr("Pilih karyawan Sales dulu", "Select Sales employee first")}
                  className={projekFieldDisabled}
                />
              ) : (
                <select
                  name="divisi"
                  value={form.divisi}
                  onChange={handleChange}
                  className={projekField}
                  required
                >
                  <option value="">{tr("Pilih Divisi", "Select Division")}</option>
                  {divisis.map((d) => (
                    <option key={d.slug} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )
            ) : (
              <input value={divisiUser} disabled className={projekFieldDisabled} />
            )}

            <div className="relative">
              <Briefcase className="absolute left-3 top-3 text-gray-400" size={18} />
              <input
                name="jenis_pekerjaan"
                value={form.jenis_pekerjaan}
                onChange={handleChange}
                placeholder={tr("Jenis Pekerjaan", "Work Type")}
                className={`${projekField} pl-10`}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {tr("Karyawan (Sales)", "Employee (Sales)")}
              </label>
              <div className="flex gap-2">
                <select
                  value={karyawanInput}
                  onChange={handleKaryawanChange}
                  className={projekField}
                  disabled={salesUsersLoading}
                >
                  <option value="">
                    {salesUsersLoading
                      ? tr("Memuat karyawan...", "Loading employees...")
                      : tr("Pilih karyawan Sales...", "Select Sales employee...")}
                  </option>
                  {salesUsers.map((u) => (
                    <option key={u.id} value={salesDisplayName(u)}>
                      {salesDisplayName(u)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addSalesKaryawan}
                  className="rounded-xl bg-indigo-600 px-4 font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  disabled={salesUsersLoading || !karyawanInput}
                >
                  {tr("Tambah", "Add")}
                </button>
              </div>
              {salesUserError ? (
                <p className="text-[11px] text-red-600 mt-1">{salesUserError}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedSalesUsers.map((user, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs border border-blue-200"
                  >
                    {salesDisplayName(user)}
                    <button
                      type="button"
                      onClick={() => removeSalesKaryawan(salesDisplayName(user))}
                      className="text-red-600 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {tr("Invite User (akun monitoring saja)", "Invite user (monitoring accounts only)")}
              </label>
              <div className="flex gap-2">
                <select
                  value={inviteUserInput}
                  onChange={(e) => setInviteUserInput(e.target.value)}
                  className={projekField}
                  disabled={salesUsersLoading}
                >
                  <option value="">
                    {salesUsersLoading
                      ? tr("Memuat akun user...", "Loading user accounts...")
                      : tr("Pilih akun user untuk monitoring", "Select user account for monitoring")}
                  </option>
                  {inviteUsers.map((u) => (
                    <option key={u.id} value={inviteDisplayName(u)}>
                      {inviteDisplayName(u)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addInviteUser}
                  className="rounded-xl bg-indigo-600 px-4 font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  disabled={salesUsersLoading || !inviteUserInput}
                >
                  Invite
                </button>
              </div>
              {inviteUserError ? (
                <p className="text-[11px] text-red-600 mt-1">{inviteUserError}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedInviteUsers.map((inviteUser) => (
                  <span
                    key={inviteUser.id}
                    className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs border border-indigo-200"
                  >
                    {inviteDisplayName(inviteUser)}
                    <button
                      type="button"
                      onClick={() => removeInviteUser(inviteUser.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <MapPin className="absolute left-3 top-3 text-gray-400" size={18} />
              <input
                name="alamat"
                value={form.alamat}
                onChange={handleChange}
                placeholder={tr("Lokasi", "Location")}
                className={`${projekField} pl-10`}
              />
            </div>

            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="date"
                name="start_date"
                value={form.start_date}
                onChange={handleChange}
                className={`projek-kerja-date-input ${projekField} pl-10`}
                required
              />
            </div>

            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className={projekField}
            >
              <option value="Dibuat">{tr("Dibuat", "Created")}</option>
              <option value="Persiapan">{tr("Persiapan", "Preparation")}</option>
              <option value="Proses Pekerjaan">{tr("Proses Pekerjaan", "Work In Progress")}</option>
              <option value="Editing">Editing</option>
              <option value="Invoicing">Invoicing</option>
              <option value="Selesai">{tr("Selesai", "Completed")}</option>
            </select>

            <input
              name="file_folder_name"
              value={form.file_folder_name}
              onChange={handleChange}
              placeholder={tr("Folder Dokumen awal (opsional)", "Initial Document Folder (optional)")}
              className={projekField}
            />

            <input
              name="photo_folder_name"
              value={form.photo_folder_name}
              onChange={handleChange}
              placeholder={tr("Folder Foto awal (opsional)", "Initial Photo Folder (optional)")}
              className={projekField}
            />

            <textarea
              name="problem_description"
              value={form.problem_description}
              onChange={handleChange}
              placeholder={tr("Deskripsi", "Description")}
              className={`${projekField} min-h-[100px] resize-y md:col-span-2`}
            />

            {/* Barang Dibeli */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <ShoppingCart size={16} className="text-blue-600" />
                {tr("Barang yang Dibeli", "Purchased Items")}
              </label>
              <textarea
                name="barang_dibeli"
                value={form.barang_dibeli}
                onChange={handleChange}
                placeholder={tr("Contoh: 2 pcs kabel HDMI, 1 unit monitor, dll.", "Example: 2 HDMI cables, 1 monitor unit, etc.")}
                className={`${projekField} min-h-[88px] resize-y`}
                rows={3}
              />
            </div>

            <button
              type="submit"
              disabled={
                loading ||
                salesUsersLoading ||
                selectedSalesUsers.length === 0 ||
                ((role === "super_admin" || divisiUser === "Sales") && !form.divisi)
              }
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 py-3 font-semibold text-white shadow-md shadow-indigo-900/15 transition hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 md:col-span-2"
            >
              {loading ? tr("Menyimpan...", "Saving...") : tr("Simpan Projek", "Save Project")}
            </button>
          </form>
        </DashboardSurface>
      )}

      {/* ================= TABLE ================= */}
      <DashboardSurface className="max-w-full p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/15 to-indigo-500/10 ring-1 ring-sky-500/20 sm:h-11 sm:w-11">
              <Activity size={22} className="text-sky-700" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {tr("Data Projek Kerja", "Project Data")}
              </h2>
              {role === "super_admin" && isSelesaiContext ? (
                <p className="mt-1 text-xs text-slate-500">
                  Hanya proyek status <span className="font-medium text-gray-700">Selesai</span>
                  {currentDivisi ? (
                    <>
                      {" · "}
                      divisi <span className="font-medium text-gray-700">{divisiLabel(currentDivisi)}</span>
                    </>
                  ) : (
                    <> · semua divisi</>
                  )}
                </p>
              ) : null}
              {isArchiveContext ? (
                <p className="mt-1 text-xs text-slate-500">
                  Menampilkan proyek yang sudah di-<span className="font-medium text-slate-700">archive</span>.
                </p>
              ) : null}
            </div>
          </div>
          <div className="relative w-full shrink-0 sm:mt-0 sm:w-72">
            <input
              type="text"
              placeholder={tr("Cari divisi, tugas, karyawan, lokasi, status...", "Search division, task, employee, location, status...")}
              value={searchTerm}
              onChange={handleSearchChange}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
            />
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
        </div>

        <div ref={tableScrollRef} className="w-full overflow-x-auto rounded-xl border border-slate-200/80">
          <div className="inline-block min-w-full align-middle">
            <table className="min-w-full text-sm" style={{ minWidth: "1180px", tableLayout: "fixed" }}>
              <thead className="border-b border-slate-200 bg-slate-50/95 text-slate-600">
                <tr className="text-left bg-slate-50/95">
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '90px' }}>
                    <Building size={16} className="inline mr-1 text-gray-400" /> {tr("Divisi", "Division")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ minWidth: '220px' }}>
                    <Briefcase size={16} className="inline mr-1 text-gray-400" /> {tr("Tugas", "Task")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '150px' }}>
                    <User size={16} className="inline mr-1 text-gray-400" /> {tr("Karyawan", "Employee")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '180px' }}>
                    <MapPin size={16} className="inline mr-1 text-gray-400" /> {tr("Lokasi", "Location")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '110px' }}>
                    <Calendar size={16} className="inline mr-1 text-gray-400" /> {tr("Tanggal", "Date")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '120px' }}>
                    <FileText size={16} className="inline mr-1 text-gray-400" /> {tr("Deskripsi", "Description")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '110px' }}>
                    <ShoppingCart size={16} className="inline mr-1 text-gray-400" /> {tr("Barang", "Items")}
                  </th>
                  <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: '140px' }}>
                    <Activity size={16} className="inline mr-1 text-gray-400" /> {tr("Status", "Status")}
                  </th>
                  <th className="p-2.5 font-semibold text-center whitespace-nowrap" style={{ width: '160px' }}>
                    <Settings size={16} className="inline mr-1 text-gray-400" /> {tr("Aksi", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {listLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`} className="border-b border-slate-100">
                      <td className="p-2.5"><Skeleton className="h-7 w-16 rounded-lg" /></td>
                      <td className="p-2.5"><Skeleton className="h-4 w-4/5 rounded-md" /></td>
                      <td className="p-2.5"><Skeleton className="h-7 w-28 rounded-lg" /></td>
                      <td className="p-2.5"><Skeleton className="h-4 w-24 rounded-md" /></td>
                      <td className="p-2.5"><Skeleton className="h-4 w-20 rounded-md" /></td>
                      <td className="p-2.5"><Skeleton className="h-7 w-8 rounded-lg" /></td>
                      <td className="p-2.5"><Skeleton className="h-4 w-12 rounded-md" /></td>
                      <td className="p-2.5"><Skeleton className="h-6 w-24 rounded-full" /></td>
                      <td className="p-2.5">
                        <div className="flex justify-center gap-1.5">
                          <Skeleton className="h-7 w-7 rounded-lg" />
                          <Skeleton className="h-7 w-7 rounded-lg" />
                          <Skeleton className="h-7 w-7 rounded-lg" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-4 sm:p-6">
                      <div
                        className="sticky left-4 sm:left-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 py-10 text-center text-sm text-slate-500"
                        style={{
                          width: tableVisibleWidth
                            ? `${Math.max(240, tableVisibleWidth - (tableVisibleWidth < 640 ? 32 : 48))}px`
                            : "100%",
                          maxWidth: "100%",
                        }}
                      >
                        {tr("Tidak ada data yang cocok", "No matching data")}
                      </div>
                    </td>
                  </tr>
                ) : (
                  currentItems.map((item) => {
                    const isHighlighted = Number(highlightProjekId) === Number(item.id);
                    return (
                      <tr
                        key={item.id}
                        ref={(el) => {
                          if (el) rowRefs.current[item.id] = el;
                        }}
                        id={isHighlighted ? `projek-row-${item.id}` : undefined}
                        className={`border-b border-slate-100 transition hover:bg-slate-50/70 ${isHighlighted
                            ? "bg-indigo-50 ring-2 ring-indigo-500 ring-inset shadow-sm"
                            : ""
                          }`}
                      >
                        <td className="p-2.5">
                          <select
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow-sm outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-500/20"
                            value={divisiKey(item.divisi)}
                            title="Divisi yang pernah terlibat (klik untuk lihat)"
                            onChange={(e) => {
                              e.target.value = divisiKey(item.divisi);
                            }}
                          >
                            {Array.isArray(item.divisi_flow) && item.divisi_flow.length > 0 ? (
                              item.divisi_flow.map((d, idx) => (
                                <option key={`${d}-${idx}`} value={divisiKey(d)}>
                                  {divisiLabel(d)}
                                </option>
                              ))
                            ) : (
                              <option value={divisiKey(item.divisi)}>{divisiLabel(item.divisi)}</option>
                            )}
                          </select>
                        </td>
                        <td className="p-2.5">
                          <Link
                            to={`${basePath}/projek-kerja/foto/${item.id}`}
                            className="w-full truncate text-left font-medium text-slate-800 transition hover:text-indigo-600 hover:underline block"
                            title={tr("Buka halaman dokumen projek", "Open project document page")}
                          >
                            {item.jenis_pekerjaan}
                          </Link>
                        </td>
                        <td className="p-2.5">
                          {(() => {
                            const rows = buildKaryawanDropdownRows(item);
                            const currentName = getCurrentKaryawanName(item);
                            if (rows.length <= 1) {
                              const row = rows[0];
                              const label = row
                                ? row.isInvite
                                ? `${row.display} (Invite)`
                                : row.display
                                : currentName || "-";
                              return <span className="truncate block">{label}</span>;
                            }
                            return (
                              <select
                                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow-sm outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-500/20"
                                value={currentName}
                                onChange={(e) => {
                                  e.target.value = currentName;
                                }}
                                title="Karyawan yang terlibat di project"
                              >
                                {rows.map((row, idx) => (
                                  <option key={`${row.display}-${idx}`} value={row.display}>
                                    {row.isInvite ? `${row.display} (Invite)` : row.display}
                                  </option>
                                ))}
                              </select>
                            );
                          })()}
                        </td>
                        <td className="p-2.5 truncate">{item.alamat}</td>
                        <td className="p-2.5 whitespace-nowrap">{new Date(item.start_date).toLocaleDateString("id-ID")}</td>
                        <td className="p-2.5">
                          {item.problem_description ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDescText(item.problem_description);
                                setNewDesc(item.problem_description);
                                setCurrentId(item.id);
                                setEditDesc(false);
                                setShowDesc(true);
                              }}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                              title={tr("Lihat deskripsi", "View description")}
                            >
                              <Eye size={14} aria-hidden />
                            </button>
                          ) : "-"}
                        </td>
                        <td className="p-2.5">
                          {item.barang_dibeli ? (
                            <button
                              type="button"
                              onClick={() => {
                                setBarangText(item.barang_dibeli);
                                setNewBarang(item.barang_dibeli);
                                setCurrentId(item.id);
                                setEditBarang(false);
                                setShowBarangModal(true);
                              }}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                              title={tr("Lihat barang dibeli", "View purchased items")}
                            >
                              <Eye size={14} aria-hidden />
                            </button>
                          ) : "-"}
                        </td>
                        <td className="p-2.5">
                          <button
                            onClick={() => openTimelineModal(item)}
                            className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer transition-all duration-200 hover:-translate-y-[1px] hover:shadow-sm ${getStatusColor(item.status)} whitespace-nowrap inline-block max-w-full truncate`}
                            title="Klik untuk lihat timeline"
                          >
                            {displayStatus(item.status)}
                          </button>
                        </td>
                        <td className="p-2.5">
                          <div className="flex justify-center items-center gap-1">
                            <Link
                              to={`${basePath}/projek-kerja/foto/${item.id}`}
                              className={`${actionIconBtn} text-slate-600 hover:bg-slate-50`}
                              title={tr("Lihat Foto", "View Photos")}
                            >
                              <FileText size={18} />
                            </Link>
                            {canManageProject && (
                              <Link
                                to={`${basePath}/projek-kerja/berita-acara/${item.id}`}
                                className={`${actionIconBtn} text-indigo-600 hover:bg-indigo-50`}
                                title={tr("Berita Acara", "Minutes Report")}
                              >
                                <ClipboardCheck size={18} />
                              </Link>
                            )}
                            {!isUserRole && item.file_url && (
                              <a
                                href={item.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className={`${actionIconBtn} text-sky-600 hover:bg-sky-50`}
                                title={tr("Download File", "Download File")}
                              >
                                <Download size={18} />
                              </a>
                            )}
                            {canOpenBiayaAction(item) && (
                              <>
                                {!isUserRole && !isArchiveContext && canEditProjectAction(item) ? (
                                  <Link
                                    to={`${basePath}/projek-kerja/edit/${item.id}`}
                                    onClick={() => {
                                      try {
                                        sessionStorage.setItem(
                                          projekKerjaPaginationStorageKey(location.pathname),
                                          String(currentPage)
                                        );
                                      } catch (_) {}
                                    }}
                                    className={`${actionIconBtn} text-blue-600 hover:bg-blue-50`}
                                    title="Edit project & oper divisi"
                                  >
                                    <Edit3 size={18} />
                                  </Link>
                                ) : null}
                                <button
                                  onClick={() => openUangModal(item)}
                                  className={`${actionIconBtn} ${item.is_lunas ? "text-emerald-600 hover:bg-emerald-50" : "text-amber-600 hover:bg-amber-50"}`}
                                  title={item.is_lunas ? "Biaya (Lunas)" : "Biaya (Belum Lunas)"}
                                >
                                  <DollarSign size={18} />
                                </button>
                                {isArchiveContext ? (
                                  <button
                                    onClick={() => handleUnarchiveProject(item)}
                                    className={`${actionIconBtn} text-emerald-600 hover:bg-emerald-50`}
                                    title={tr("Batalkan Archive", "Cancel Archive")}
                                  >
                                    <RotateCcw size={18} />
                                  </button>
                                ) : null}
                              </>
                            )}
                            {!isUserRole && !isArchiveContext && canEditProjectAction(item) && (
                              <button
                                onClick={() => handleDelete(item.id)}
                                className={`${actionIconBtn} text-red-600 hover:bg-red-50`}
                                title={tr("Hapus", "Delete")}
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= PAGINATION ================= */}
        {filteredData.length > 0 && (
          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-600">
              {tr("Menampilkan", "Showing")} {indexOfFirstItem + 1} - {Math.min(indexOfLastItem, totalItems)} {tr("dari", "of")} {totalItems}{" "}
              {tr("data", "records")}
            </div>
            <div className="flex gap-2">
              <button
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${currentPage === 1 ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400" : "border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50"}`}
              >
                ← Prev
              </button>
              <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${currentPage === totalPages ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400" : "border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50"}`}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </DashboardSurface>

      {/* ================= MODAL DESKRIPSI ================= */}
      {showDesc && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xl ring-1 ring-slate-900/5">
            <button
              type="button"
              onClick={() => setShowDesc(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors z-10"
              aria-label={tr("Tutup", "Close")}
            >
              <X size={18} />
            </button>
            <h3 className="text-xl font-bold mb-4 pr-8">Deskripsi Pekerjaan</h3>
            {!editDesc ? (
              <>
                <p className="text-gray-700 whitespace-pre-line max-h-[60vh] overflow-y-auto">{descText || "-"}</p>
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    onClick={() => setEditDesc(true)}
                    disabled={!canEditCurrentProject}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!canEditCurrentProject ? "Tidak ada akses" : undefined}
                  >
                    Edit
                  </button>
                  <button onClick={() => setShowDesc(false)} className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg">Tutup</button>
                </div>
              </>
            ) : (
              <>
                <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className={`${projekField} h-32`} />
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    onClick={handleUpdateDesc}
                    disabled={!canEditCurrentProject}
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Simpan
                  </button>
                  <button onClick={() => setEditDesc(false)} className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg">Batal</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL BARANG DIBELI ================= */}
      {showBarangModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xl ring-1 ring-slate-900/5">
            <button
              type="button"
              onClick={() => setShowBarangModal(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors z-10"
              aria-label={tr("Tutup", "Close")}
            >
              <X size={18} />
            </button>
            <h3 className="text-xl font-bold mb-4 pr-8 flex items-center gap-2">
              <ShoppingCart className="text-blue-600" />
              Barang yang Dibeli
            </h3>
            {!editBarang ? (
              <>
                <p className="text-gray-700 whitespace-pre-line max-h-[60vh] overflow-y-auto">{barangText}</p>
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    onClick={() => {
                      setNewBarang(barangText);
                      setEditBarang(true);
                    }}
                    disabled={!canEditCurrentProject}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setShowBarangModal(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg"
                  >
                    Tutup
                  </button>
                </div>
              </>
            ) : (
              <>
                <textarea
                  value={newBarang}
                  onChange={(e) => setNewBarang(e.target.value)}
                  className={`${projekField} h-32`}
                  placeholder="Masukkan barang yang dibeli..."
                />
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    onClick={handleUpdateBarang}
                    disabled={!canEditCurrentProject}
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
                  >
                    Simpan
                  </button>
                  <button
                    onClick={() => setEditBarang(false)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg"
                  >
                    Batal
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL TIMELINE STATUS ================= */}
      {showTimelineModal && selectedItem && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xl ring-1 ring-slate-900/5">
            <button
              type="button"
              onClick={() => setShowTimelineModal(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors z-10"
              aria-label={tr("Tutup", "Close")}
            >
              <X size={18} />
            </button>
            <h3 className="mb-4 pr-8 flex items-center gap-2 text-xl font-bold text-slate-900">
              <Clock className="text-indigo-600" />
              Timeline Status
            </h3>
            <div className="mb-6 rounded-xl border border-slate-100 bg-slate-50/80 p-4 max-h-[60vh] overflow-y-auto">
              {renderStatusHistoryTimeline(selectedItem)}
            </div>
            <div className="text-xs text-gray-500 text-center mb-4">
              Untuk mengubah status, silakan edit pekerjaan di halaman Edit
            </div>
            <div className="flex justify-end">
              <button onClick={() => setShowTimelineModal(false)} className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-2 rounded-lg font-medium transition">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL BIAYA ================= */}
      {showUangModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4 md:p-6 backdrop-blur-sm">
          <div className="relative my-auto sm:my-8 max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xl ring-1 ring-slate-900/5">
            <button
              type="button"
              onClick={() => setShowUangModal(false)}
              className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors z-10"
              aria-label={tr("Tutup", "Close")}
            >
              <X size={20} />
            </button>
            <div className="mb-4 border-b border-slate-100 pb-4 pr-10">
              <h3 className="flex items-center gap-3 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 ring-1 ring-amber-500/25">
                  <DollarSign className="text-amber-700" size={22} />
                </span>
                <span className="min-w-0 flex-1 break-words">
                  {(() => {
                    const currentProject = dataList.find((i) => i.id === currentId);
                    const baseTitle = tr("Biaya Jalan, Pengeluaran & Reimbursment", "Travel, Expense & Reimbursement Costs");
                    return currentProject?.jenis_pekerjaan
                      ? `${baseTitle} - ${currentProject.jenis_pekerjaan}`
                      : baseTitle;
                  })()}
                </span>
              </h3>
              <p className="mt-2 max-w-3xl text-xs sm:text-sm text-slate-500">
                {role === "super_admin" && !restrictedInvitedBiayaView
                  ? tr(
                    "Tambah beberapa baris per kategori; total dihitung otomatis. Unduh ke Excel (CSV) untuk laporan.",
                    "Add multiple rows per category; totals are calculated automatically. Download as Excel (CSV) for reporting.",
                  )
                  : tr(
                    "Menampilkan biaya atas nama Anda (Biaya Jalan, Pengeluaran, dan Reimbursment) pada project ini. Karyawan lain tidak melihat entri Anda.",
                    "Showing costs under your name (travel, expense, and reimbursement) for this project. Other employees do not see your entries.",
                  )}
              </p>
            </div>
            {(() => {
              const item = dataList.find(i => i.id === currentId);
              if (!item?.is_lunas) return null;
              return (
                <div className="mb-4 text-xs text-amber-800 bg-amber-100 border border-amber-300 px-3 py-2 rounded-lg">
                  {tr("Status pembayaran", "Payment status")}: <span className="font-semibold">{tr("Lunas", "Paid")}</span>.{" "}
                  {restrictedInvitedBiayaView
                    ? tr("Tampilan pembacaan untuk akun Anda.", "Read-only view for your account.")
                    : role === "super_admin"
                      ? tr(
                        "Biaya terkunci. Klik «Batalkan Lunas» di bawah untuk mengubah.",
                        "Costs are locked. Click «Mark Unpaid» below to make changes.",
                      )
                      : tr("Admin tidak bisa edit.", "Admin cannot edit.")}
                </div>
              );
            })()}

            {!editUang ? (
              <>
                {(() => {
                  const rowItem = dataList.find((i) => i.id === currentId);
                  const projectMarkedLunas = Boolean(rowItem?.is_lunas);
                  const jalanRows = rowsForProjekBiayaModal(flattenBiayaCategory(biayaBuckets.jalan));
                  const pengeluaranRows = rowsForProjekBiayaModal(flattenBiayaCategory(biayaBuckets.pengeluaran));
                  const reimbRows = rowsForProjekBiayaModal(flattenBiayaCategory(biayaBuckets.reimbursment));
                  const kategoriCols = [
                    { key: "jalan", label: tr("Biaya Jalan", "Travel Cost"), rows: jalanRows },
                    {
                      key: "pengeluaran",
                      label: tr("Biaya Pengeluaran", "Expense Cost"),
                      rows: pengeluaranRows,
                    },
                    {
                      key: "reimbursment",
                      label: tr("Biaya Reimbursment", "Reimbursement Cost"),
                      rows: reimbRows,
                    },
                  ];
                  const renderEntryCard = (colKey, r) => {
                    const rowPaidDisplay =
                      Boolean(projectMarkedLunas) || Boolean(r.is_lunas);
                    return (
                      <div
                        key={`${colKey}-${r.__idx}`}
                        className="text-xs border border-gray-200 rounded-lg p-2 bg-white shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-gray-900">{formatRupiah(parseRibuanId(r.nominal))}</span>
                          {role === "super_admin" ? (
                            <button
                              type="button"
                              onClick={() => handleToggleItemLunas(colKey, r.__idx)}
                              className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-medium ${rowPaidDisplay ? "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200" : "bg-yellow-100 text-amber-900 border-amber-300 hover:bg-amber-200"}`}
                              title={
                                rowPaidDisplay
                                  ? tr("Klik untuk batalkan lunas item", "Click to mark item as unpaid")
                                  : tr("Klik untuk lunaskan item", "Click to mark item as paid")
                              }
                            >
                              {rowPaidDisplay ? tr("Lunas", "Paid") : tr("Belum", "Unpaid")}
                            </button>
                          ) : (
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-medium ${rowPaidDisplay ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-yellow-100 text-amber-900 border-amber-300"}`}
                            >
                              {rowPaidDisplay ? tr("Lunas", "Paid") : tr("Belum", "Unpaid")}
                            </span>
                          )}
                        </div>
                        {r.oleh ? (
                          <p className="mt-1 text-[11px] text-gray-500">
                            <span className="font-medium text-gray-600">{r.oleh}</span>
                            {r.created_at &&
                              (() => {
                                const d = new Date(r.created_at);
                                if (!Number.isNaN(d.getTime())) {
                                  return ` · ${d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}`;
                                }
                                return "";
                              })()}
                          </p>
                        ) : null}
                        {r.keterangan ? <p className="mt-1 text-gray-600 whitespace-pre-wrap break-words">{r.keterangan}</p> : null}
                        {r.photoPaths && r.photoPaths.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {(r.photoItems?.length ? r.photoItems : r.photoPaths.map((path) => ({ path, uploadedAt: r.created_at }))).map((photo, photoIdx) => (
                              <button
                                key={photoIdx}
                                type="button"
                                onClick={() =>
                                  setBiayaPhotoPreview({
                                    url: storagePhotoUrl(photo.path),
                                    uploadedAt: photo.uploadedAt || r.created_at,
                                  })
                                }
                                className="inline-flex items-center gap-0.5 px-2 py-1 bg-slate-100 text-slate-700 rounded text-[10px] border border-slate-300 hover:bg-slate-200"
                                title={tr("Klik untuk lihat foto", "Click to view photo")}
                              >
                                <Eye size={12} className="shrink-0" />
                                {r.photoPaths.length > 1 ? (
                                  <span className="font-medium tabular-nums">{photoIdx + 1}</span>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  };
                  const renderKategoriColumn = (wantLunas) => (
                    <div className="space-y-3">
                      {kategoriCols.map((col) => {
                        const shown = filterDisplayedBiayaByLunas(col.rows, wantLunas, projectMarkedLunas);
                        const meta = rowItem?.biaya_edit_meta?.[col.key];
                        return (
                          <div key={col.key} className="rounded-xl border border-slate-200/90 bg-white/90 p-3 shadow-sm ring-1 ring-slate-900/[0.02]">
                            <p className="mb-2 border-b border-slate-100 pb-2 text-sm font-bold text-slate-800">{col.label}</p>
                            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                              {shown.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-slate-200 py-3 text-center text-xs text-slate-400">
                                  {tr("Belum ada data", "No data yet")}
                                </p>
                              ) : (
                                shown.map((r) => renderEntryCard(col.key, r))
                              )}
                            </div>
                            <p className={`mt-2 pt-2 border-t text-xs font-semibold ${wantLunas ? "text-emerald-800" : "text-amber-900"}`}>
                              {tr("Subtotal", "Subtotal")}: {formatRupiah(sumNominalRows(shown))}
                            </p>
                            <BiayaMetaFooter meta={meta} />
                          </div>
                        );
                      })}
                    </div>
                  );
                  const totalBelum =
                    sumNominalRows(filterDisplayedBiayaByLunas(jalanRows, false, projectMarkedLunas)) +
                    sumNominalRows(filterDisplayedBiayaByLunas(pengeluaranRows, false, projectMarkedLunas)) +
                    sumNominalRows(filterDisplayedBiayaByLunas(reimbRows, false, projectMarkedLunas));
                  const totalLunas =
                    sumNominalRows(filterDisplayedBiayaByLunas(jalanRows, true, projectMarkedLunas)) +
                    sumNominalRows(filterDisplayedBiayaByLunas(pengeluaranRows, true, projectMarkedLunas)) +
                    sumNominalRows(filterDisplayedBiayaByLunas(reimbRows, true, projectMarkedLunas));
                  const grandTotal = totalBelum + totalLunas;
                  return (
                    <>
                      <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2 md:gap-5">
                        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/70 to-white p-4 shadow-sm ring-1 ring-slate-900/[0.03] sm:p-5">
                          <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                            <span className="h-2 w-2 rounded-full bg-slate-400 shadow-sm shadow-slate-400/40" />
                            {tr("Belum Lunas", "Unpaid")}
                          </h4>
                          {renderKategoriColumn(false)}
                        </div>
                        <div className="rounded-2xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/40 to-white p-4 shadow-sm ring-1 ring-indigo-900/[0.03] sm:p-5">
                          <h4 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
                            <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500/35" />
                            {tr("Sudah Lunas", "Paid")}
                          </h4>
                          {renderKategoriColumn(true)}
                        </div>
                      </div>
                      {role === "super_admin" && (
                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{tr("Total belum lunas", "Total unpaid")}</p>
                            <p className="text-base font-bold tabular-nums text-slate-900">{formatRupiah(totalBelum)}</p>
                          </div>
                          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">{tr("Total sudah lunas", "Total paid")}</p>
                            <p className="text-base font-bold tabular-nums text-indigo-900">{formatRupiah(totalLunas)}</p>
                          </div>
                          <div className="rounded-xl border border-slate-200 bg-white p-3 sm:col-span-1">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{tr("Total keseluruhan", "Grand total")}</p>
                            <p className="text-lg font-bold tabular-nums text-slate-900">{formatRupiah(grandTotal)}</p>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
                <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 mt-6">
                  {role === "super_admin" && (() => {
                    const item = dataList.find(i => i.id === currentId);
                    return (
                      <button
                        type="button"
                        onClick={() => item && handleSetLunas(item, !item.is_lunas)}
                        className={`w-full sm:w-auto px-4 py-2 rounded-lg text-white font-medium transition ${item?.is_lunas ? "bg-slate-600 hover:bg-slate-700" : "bg-indigo-600 hover:bg-indigo-700"}`}
                      >
                        {item?.is_lunas ? tr("Batalkan Lunas", "Mark Unpaid") : tr("Tandai Lunas", "Mark Paid")}
                      </button>
                    );
                  })()}
                  {role === "super_admin" && !restrictedInvitedBiayaView ? (
                    <button
                      type="button"
                      onClick={handleExportBiaya}
                      className="w-full sm:w-auto bg-slate-700 hover:bg-slate-800 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 font-medium transition"
                    >
                      <Download size={18} />
                      {tr("Unduh Excel (CSV)", "Download Excel (CSV)")}
                    </button>
                  ) : null}
                  {canEditCurrentBiayaProject && !Boolean(currentProject?.is_lunas) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBiayaBuckets((prev) => ({
                          jalan: { existing: prev.jalan.existing, new: [] },
                          pengeluaran: { existing: prev.pengeluaran.existing, new: [] },
                          reimbursment: { existing: prev.reimbursment.existing, new: [] },
                        }));
                        setEditUang(true);
                      }}
                      className="w-full sm:w-auto px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition"
                    >
                      {tr("Edit", "Edit")}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setShowUangModal(false)}
                    className="w-full sm:w-auto bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium transition"
                  >
                    {tr("Tutup", "Close")}
                  </button>
                </div>
              </>
            ) : (
              <>
                {(() => {
                  const kategoriCols = [
                    { key: "jalan", label: tr("Biaya Jalan", "Travel Cost"), shortLabel: tr("Biaya Jalan & Keterangan", "Travel Cost & Description"), color: "border-emerald-200 bg-emerald-50/40" },
                    { key: "pengeluaran", label: tr("Biaya Pengeluaran", "Expense Cost"), shortLabel: tr("Biaya Pengeluaran & Keterangan", "Expense Cost & Description"), color: "border-blue-200 bg-blue-50/40" },
                    { key: "reimbursment", label: tr("Biaya Reimbursment", "Reimbursement Cost"), shortLabel: tr("Biaya Reimbursment & Keterangan", "Reimbursement Cost & Description"), color: "border-violet-200 bg-violet-50/40" },
                  ];
                  const editItem = dataList.find((i) => i.id === currentId);

                  return (
                    <>
                      {/* Panel atas: hanya data yang sudah ada di database */}
                      <section className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 shadow-sm">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                          <div>
                            <h4 className="text-sm font-bold text-slate-800">
                              {tr("Data tersimpan", "Saved data")}
                            </h4>
                            <p className="text-xs text-slate-500">
                              {tr(
                                "Edit baris yang sudah tersimpan. Baris lunas: nominal dikunci.",
                                "Edit saved rows. Paid rows: amount is locked.",
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                          {kategoriCols.map((col) => {
                            const meta = editItem?.biaya_edit_meta?.[col.key];
                            const existingRows = biayaBuckets[col.key]?.existing || [];
                            return (
                              <div key={`saved-${col.key}`} className={`rounded-xl border p-3 ${col.color}`}>
                                <p className="mb-2 text-sm font-semibold text-gray-800">{col.shortLabel}</p>
                                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                                  {existingRows.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-slate-200 bg-white/80 px-2 py-4 text-center text-xs text-slate-400">
                                      {tr("Belum ada data", "No saved entries")}
                                    </p>
                                  ) : (
                                    existingRows.map((row, idx) =>
                                      renderBiayaEditRow(col.key, "existing", idx, row)
                                    )
                                  )}
                                </div>
                                <p className="mt-2 text-xs font-semibold text-slate-700">
                                  {tr("Subtotal tersimpan", "Saved subtotal")}:{" "}
                                  {formatRupiah(sumBiayaRows(existingRows))}
                                </p>
                                <BiayaMetaFooter meta={meta} />
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      {/* Panel bawah: hanya baris baru dari tombol + */}
                      <section className="mb-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 pb-3">
                          <div>
                            <h4 className="text-sm font-bold text-emerald-900">
                              {tr("Tambah biaya baru", "Add new expense")}
                            </h4>
                            <p className="text-xs text-emerald-800/80">
                              {tr(
                                "Tekan + di kategori yang ingin ditambah. Data di sini belum tersimpan sampai Anda klik Simpan.",
                                "Press + on the category you want to add to. Data here is not saved until you click Save.",
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                          {kategoriCols.map((col) => {
                            const newRows = biayaBuckets[col.key]?.new || [];
                            return (
                              <div
                                key={`new-${col.key}`}
                                className="rounded-xl border border-emerald-200 bg-white/90 p-3 shadow-sm"
                              >
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-emerald-900">{col.label}</p>
                                  <button
                                    type="button"
                                    onClick={() => addBiayaRow(col.key)}
                                    className="shrink-0 rounded-lg border border-emerald-400 bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                                    title={tr("Tambah baris baru", "Add new row")}
                                  >
                                    <Plus size={18} />
                                  </button>
                                </div>
                                <div className="min-h-[4.5rem] max-h-56 space-y-2 overflow-y-auto pr-1">
                                  {newRows.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-emerald-200 bg-emerald-50/60 px-2 py-6 text-center text-xs text-emerald-700/75">
                                      {tr("Tekan + untuk menambah", "Press + to add")}
                                    </p>
                                  ) : (
                                    newRows.map((row, idx) =>
                                      renderBiayaEditRow(col.key, "new", idx, row)
                                    )
                                  )}
                                </div>
                                <p className="mt-2 text-xs font-semibold text-emerald-800">
                                  {tr("Subtotal baru", "New subtotal")}: {formatRupiah(sumBiayaRows(newRows))}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </>
                  );
                })()}
                <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-base font-bold text-amber-900">
                    {tr("Total keseluruhan", "Grand total")}:{" "}
                    {formatRupiah(
                      sumBiayaBucket(biayaBuckets.jalan) +
                      sumBiayaBucket(biayaBuckets.pengeluaran) +
                      sumBiayaBucket(biayaBuckets.reimbursment)
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 mt-6">
                  <button
                    type="button"
                    onClick={handleUpdateUang}
                    disabled={!canEditCurrentBiayaProject || isSavingBiaya}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSavingBiaya ? (
                      <>
                        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        {tr("Menyimpan...", "Saving...")}
                      </>
                    ) : (
                      tr("Simpan", "Save")
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isSavingBiaya}
                    onClick={() => {
                      setEditUang(false);
                      const item = dataList.find((i) => i.id === currentId);
                      if (item) {
                        setBiayaBuckets(loadBiayaBucketsFromProjek(item));
                      }
                    }}
                    className="w-full sm:w-auto bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {tr("Batal", "Cancel")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI STATUS LUNAS ================= */}
      {showLunasConfirmModal && lunasConfirmAction && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm transform transition-all animate-in fade-in zoom-in duration-200">
            {/* Header dengan icon */}
            <div className="pt-6 pb-2 px-6 flex flex-col items-center">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 ${lunasConfirmAction.newStatus
                  ? 'bg-emerald-100'
                  : 'bg-amber-100'
                }`}>
                {lunasConfirmAction.newStatus ? (
                  <CheckCircle size={32} className="text-emerald-600" />
                ) : (
                  <AlertCircle size={32} className="text-amber-600" />
                )}
              </div>

              <h3 className="text-lg font-bold text-gray-800 mb-1">
                {lunasConfirmAction.type === 'project' ? 'Ubah Status Pembayaran' : 'Ubah Status Biaya'}
              </h3>
              <p className="text-sm text-gray-500 text-center">
                Apakah Anda yakin ingin mengubah status menjadi
              </p>
            </div>

            {/* Status yang akan diubah */}
            <div className="px-6 pb-4">
              <div className={`py-3 px-4 rounded-xl text-center font-semibold ${lunasConfirmAction.newStatus
                  ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-2 border-amber-200'
                }`}>
                {lunasConfirmAction.statusText}
              </div>
            </div>

            {/* Info tambahan untuk item */}
            {lunasConfirmAction.type === 'item' && (
              <div className="px-6 pb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Nominal:</p>
                  <p className="font-semibold text-gray-700">{formatRupiah(lunasConfirmAction.nominal)}</p>
                  {lunasConfirmAction.keterangan && (
                    <>
                      <p className="text-xs text-gray-500 mb-1 mt-2">Keterangan:</p>
                      <p className="text-sm text-gray-700 truncate">{lunasConfirmAction.keterangan}</p>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Tombol Action */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={handleCancelLunasConfirm}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors text-sm"
              >
                Batal
              </button>
              <button
                onClick={lunasConfirmAction.type === 'project' ? handleConfirmProjectLunas : handleConfirmItemLunas}
                className={`flex-1 py-2.5 px-4 rounded-xl text-white font-medium transition-colors text-sm ${lunasConfirmAction.newStatus
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                  }`}
              >
                Ya, Ubah Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS BARIS BIAYA ================= */}
      {showDeleteBiayaRowModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm transform transition-all animate-in fade-in zoom-in duration-200">
            {/* Header dengan icon */}
            <div className="pt-6 pb-2 px-6 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3 bg-red-100">
                <Trash2 size={32} className="text-red-600" />
              </div>

              <h3 className="text-lg font-bold text-gray-800 mb-1">
                Hapus Baris Biaya
              </h3>
              <p className="text-sm text-gray-500 text-center">
                Apakah Anda yakin ingin menghapus baris biaya ini?
              </p>
            </div>

            {/* Info tambahan */}
            {deleteBiayaRowAction && (
              <div className="px-6 pb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Kategori:</p>
                  <p className="font-semibold text-gray-700 capitalize">
                    {deleteBiayaRowAction.key === 'jalan' ? 'Biaya Jalan' :
                      deleteBiayaRowAction.key === 'pengeluaran' ? 'Biaya Pengeluaran' :
                        'Biaya Reimbursment'}
                  </p>
                </div>
              </div>
            )}

            {/* Tombol Action */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteBiayaRowModal(false);
                  setDeleteBiayaRowAction(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors text-sm"
              >
                Batal
              </button>
              <button
                onClick={executeDeleteBiayaRow}
                className="flex-1 py-2.5 px-4 rounded-xl text-white font-medium transition-colors text-sm bg-red-600 hover:bg-red-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS PROJECT ================= */}
      {showDeleteProjectModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => !deletingProject && setShowDeleteProjectModal(false)}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-500 via-rose-500 to-orange-400" />

            <div className="flex flex-col items-center px-6 pb-2 pt-7 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-red-50 to-rose-100 shadow-inner ring-1 ring-red-100">
                <Trash2 size={30} className="text-red-600" strokeWidth={2} />
              </div>

              <h3 className="text-lg font-bold text-slate-800">
                {tr("Hapus Projek Kerja", "Delete Project")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                {tr(
                  "Projek ini akan dihapus permanen dan tidak dapat dikembalikan.",
                  "This project will be permanently removed and cannot be restored."
                )}
              </p>
            </div>

            {deleteProjectTarget ? (
              <div className="px-6 pb-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {deleteProjectTarget.report_no || tr("Projek", "Project")}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800 line-clamp-2">
                    {deleteProjectTarget.jenis_pekerjaan || "-"}
                  </p>
                  {deleteProjectTarget.alamat ? (
                    <p className="mt-1 text-xs text-slate-500 line-clamp-1">{deleteProjectTarget.alamat}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="flex gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowDeleteProjectModal(false)}
                disabled={deletingProject}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {tr("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={confirmDeleteProject}
                disabled={deletingProject}
                className="flex-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-red-500/25 transition hover:from-red-700 hover:to-rose-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {deletingProject ? tr("Menghapus...", "Deleting...") : tr("Ya, Hapus", "Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}

      {biayaPhotoPreview ? (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setBiayaPhotoPreview(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setBiayaPhotoPreview(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/50 p-1.5 text-white transition hover:bg-black/70"
              aria-label={tr("Tutup", "Close")}
            >
              <X size={18} />
            </button>
            <img decoding="async" loading="lazy"
              src={biayaPhotoPreview.url}
              alt={tr("Lampiran biaya", "Expense attachment")}
              className="max-h-[70vh] w-full object-contain bg-slate-100"
            />
            <div className="border-t border-slate-100 px-4 py-3 text-center">
              <p className="text-xs text-slate-500">
                {tr("Diupload", "Uploaded")}:{" "}
                <span className="font-medium text-slate-700">
                  {formatBiayaDateTimeLabel(biayaPhotoPreview.uploadedAt)}
                </span>
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}