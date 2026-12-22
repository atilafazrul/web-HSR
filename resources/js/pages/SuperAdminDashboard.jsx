import React, { Suspense, lazy, useState, useEffect, useMemo } from "react";
import { DashboardSkeleton, PageRouteFallback, SkeletonImage } from "../components/ui/Skeleton";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  Link,
} from "react-router-dom";

import {
  ListTodo,
  CheckCircle,
  Clock,
  AlertTriangle,
  Download,
  Eye,
  Trash2,
  Building,
  Briefcase,
  User,
  MapPin,
  Calendar,
  FileText,
  Activity,
  Settings,
  Package,
  Plus,
  Settings2,
  ShoppingCart,
} from "lucide-react";

import axios from "../api/axiosConfig";
import { useDivisis } from "../utils/divisiConfig.jsx";
import DivisiModuleModal from "../components/divisi/DivisiModuleModal.jsx";
import Sidebar from "../components/layout/Sidebar";
import Header from "../components/layout/Header";
import BiayaDashboardPanel from "../components/BiayaDashboardPanel";
import {
  dashboardShellBgClass,
  DashboardWelcome,
  DashboardSurface,
  DashboardSectionHeading,
  DashboardSummaryCard,
  projekActivityStatusPillClass,
  buildDashboardKaryawanRows,
  getDashboardCurrentKaryawan,
} from "../components/dashboard/DashboardPrimitives.jsx";
import { useI18n } from "../i18n/index.jsx";

/* LAZY-LOADED PAGES */
const DynamicDivisiPage = lazy(() => import("./DynamicDivisiPage.jsx"));
const RekapPerAkun = lazy(() => import("../components/RekapPerAkun"));
const Profile = lazy(() => import("./Profile.jsx"));
const SettingsPage = lazy(() => import("./SettingsPage.jsx"));
const ITPage = lazy(() => import("./ITPage"));
const InventoryPage = lazy(() => import("./InventoryPage"));
const ServicePage = lazy(() => import("./ServicePage"));
const SalesPage = lazy(() => import("./SalesPage"));
const KontraktorPage = lazy(() => import("./KontraktorPage"));
const LogistikPage = lazy(() => import("./LogistikPage"));
const PurchasingPage = lazy(() => import("./PurchasingPage"));
const SIPLAHPage = lazy(() => import("./SIPLAHPage"));
const ProjekKerjaPage = lazy(() => import("./ProjekKerjaPage"));
const FotoProjekPage = lazy(() => import("./FotoProjekPage"));
const EditProjekKerjaPage = lazy(() => import("./EditProjekKerjaPage"));
const FormBarangPage = lazy(() => import("./FormBarangPage"));
const EditBarangPage = lazy(() => import("./EditBarangPage"));
const GeneratePDFPage = lazy(() => import("./GeneratePDFPage"));
const KaryawanPage = lazy(() => import("./KaryawanPage"));
const TargetPage = lazy(() => import("./TargetPage"));
const BiayaLuarProjekPage = lazy(() => import("./BiayaLuarProjekPage"));
const CutiApprovalPage = lazy(() => import("./CutiApprovalPage"));
const ActivityLogPage = lazy(() => import("./ActivityLogPage"));
const RfiFormPage = lazy(() => import("./RfiFormPage"));
const WorkChecklistFormPage = lazy(() => import("./WorkChecklistFormPage"));
const DailyReportFormPage = lazy(() => import("./DailyReportFormPage"));

/* BERITA ACARA */
const BeritaAcaraPage = lazy(() => import("./BeritaAcaraPage"));
const BAUFPage = lazy(() => import("./berita-acara/BAUFPage"));
const BASTPage = lazy(() => import("./berita-acara/BASTPage"));
const BAMPage = lazy(() => import("./berita-acara/BAMPage"));
const SPPDPage = lazy(() => import("./berita-acara/SPPDPage"));
const SPHPage = lazy(() => import("./berita-acara/SPHPage"));
const POPage = lazy(() => import("./berita-acara/POPage"));
const InvoicePage = lazy(() => import("./berita-acara/InvoicePage"));

/* PEMBELIAN PURCHASING */
const PembelianPage = lazy(() => import("./PembelianPage"));

/* LOGISTIK INVENTORY */
const LogistikInventoryPage = lazy(() => import("./LogistikInventoryPage"));
const LogistikFormBarangPage = lazy(() => import("./LogistikFormBarangPage"));
const LogistikEditBarangPage = lazy(() => import("./LogistikEditBarangPage"));

/* ================= MAIN ================= */

export default function SuperAdminDashboard({ user, logout }) {
  const { language } = useI18n();
  const tr = (id, en) => (language === "en" ? en : id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  const navigate = useNavigate();
  const location = useLocation();

  // Effect untuk mendeteksi resize window
  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);

    // Panggil sekali untuk set initial width
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const getPageTitle = () => {
    const path = location.pathname;

    if (path.includes("biaya-luar-projek")) return language === "en" ? "Off-Project Costs" : "Biaya Luar Projek";
    if (path.includes("projek-kerja/foto")) return language === "en" ? "Manage Photos & Documents" : "Kelola Foto & dokumen";
    if (path.includes("projek-kerja/berita-acara")) return language === "en" ? "Minutes Report" : "Berita Acara";
    if (path.includes("berita-acara/service-report")) return "Service Report";
    if (path.includes("berita-acara/po")) return "Purchase Order";
    if (path.includes("berita-acara/invoice")) return "Invoice";
    if (path.includes("berita-acara")) return language === "en" ? "Minutes Report" : "Berita Acara";
    if (path.includes("projek-kerja")) return language === "en" ? "Project Work" : "Projek Kerja";
    if (path.includes("/sales/target")) return language === "en" ? "Sales Target" : "Target Penjualan";
    if (path.includes("/it")) return "Divisi IT";
    if (path.includes("service")) return "Divisi Service";
    if (path.includes("sales")) return "Divisi Sales";
    if (path.includes("kontraktor")) return "Divisi Kontraktor";
    if (path.includes("logistik")) return "Divisi Logistik";
    if (path.includes("purchasing")) return "Divisi Purchasing";
    if (path.includes("siplah")) return "Divisi SIPLAH";
    if (path.includes("profile")) return language === "en" ? "Profile" : "Profil";
    if (path.includes("settings")) return language === "en" ? "Settings" : "Pengaturan";
    if (path.includes("dashboard")) return "Dashboard";
    if (path.includes("karyawan")) return "Profil Karyawan";
    if (path.includes("cuti-approval")) return language === "en" ? "Leave Approval" : "Approval Cuti";

    return language === "en" ? "Super Admin" : "Super Admin";
  };

  useEffect(() => {
    document.title = `WEB HSR - ${getPageTitle()}`;
  }, [language, location.pathname]);

  return (
    <div className={dashboardShellBgClass}>
      <Sidebar
        user={user}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        logout={logout}
        isExpanded={sidebarExpanded}
        setIsExpanded={setSidebarExpanded}
        navigate={navigate}
        role={user?.role}
      />

      <main
        className={`flex-1 min-w-0 flex flex-col transition-all duration-300 ${sidebarExpanded ? "lg:pl-72" : "lg:pl-20"
          }`}
      >
        <Header
          user={user}
          sidebarExpanded={sidebarExpanded}
          setSidebarExpanded={setSidebarExpanded}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />

        <div className="flex-1 p-3 sm:p-4 md:p-5 lg:p-6 xl:p-8 overflow-y-auto w-full max-w-full">
          <Suspense fallback={<PageRouteFallback />}>
            <Routes>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard user={user} windowWidth={windowWidth} />} />
            <Route path="karyawan" element={<KaryawanPage />} />
            <Route path="rekap-akun" element={<RekapPerAkun user={user} />} />
            <Route path="biaya-luar-projek" element={<BiayaLuarProjekPage />} />

            {/* APPROVAL CUTI */}
            <Route path="cuti-approval" element={<CutiApprovalPage />} />

            {/* ACTIVITY LOG */}
            <Route path="activity-log" element={<ActivityLogPage />} />

            {/* BERITA ACARA */}
            <Route path="berita-acara" element={<BeritaAcaraPage />} />
            <Route path="berita-acara/bam" element={<BAMPage />} />
            <Route path="berita-acara/bauf" element={<BAUFPage />} />
            <Route path="berita-acara/bast" element={<BASTPage />} />
            <Route path="berita-acara/sppd" element={<SPPDPage />} />
            <Route path="berita-acara/sph" element={<SPHPage />} />
            <Route path="berita-acara/po" element={<POPage />} />
            <Route path="berita-acara/invoice" element={<InvoicePage />} />
            <Route path="berita-acara/service-report" element={<GeneratePDFPage user={user} />} />

            <Route path="it">
              <Route index element={<ITPage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
            </Route>

            <Route path="service">
              <Route index element={<ServicePage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="berita-acara" element={<BeritaAcaraPage />} />
              <Route path="berita-acara/bam" element={<BAMPage />} />
              <Route path="berita-acara/bauf" element={<BAUFPage />} />
              <Route path="berita-acara/bast" element={<BASTPage />} />
              <Route path="berita-acara/sppd" element={<SPPDPage />} />
              <Route path="berita-acara/sph" element={<SPHPage />} />
              <Route path="berita-acara/po" element={<POPage />} />
              <Route path="berita-acara/invoice" element={<InvoicePage />} />
              <Route path="berita-acara/service-report" element={<GeneratePDFPage user={user} />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
            </Route>

            <Route path="sales">
              <Route index element={<SalesPage user={user} />} />
              <Route path="target" element={<TargetPage />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
            </Route>

            <Route path="kontraktor">
              <Route index element={<KontraktorPage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
              <Route path="rfi" element={<RfiFormPage />} />
              <Route path="work-checklist/:type" element={<WorkChecklistFormPage />} />
              <Route path="daily-report" element={<DailyReportFormPage />} />
            </Route>

            <Route path="logistik">
              <Route index element={<LogistikPage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
              <Route path="inventory" element={<LogistikInventoryPage />} />
              <Route path="inventory/tambah" element={<LogistikFormBarangPage />} />
              <Route path="inventory/edit/:id" element={<LogistikEditBarangPage />} />
            </Route>

            <Route path="purchasing">
              <Route index element={<PurchasingPage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
              <Route path="pembelian" element={<PembelianPage />} />
            </Route>

            <Route path="siplah">
              <Route index element={<SIPLAHPage user={user} />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
            </Route>

            {/* UNIVERSAL DYNAMIC DIVISI & MODULES ROUTES */}
            <Route path=":divisiSlug">
              <Route index element={<DynamicDivisiPage />} />
              <Route path="projek" element={<ProjekKerjaPage />} />
              <Route path="projek/archive" element={<ProjekKerjaPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="inventory/tambah" element={<FormBarangPage />} />
              <Route path="inventory/edit/:id" element={<EditBarangPage />} />
              <Route path="inventory-umum" element={<InventoryPage />} />
              <Route path="inventory-umum/tambah" element={<FormBarangPage />} />
              <Route path="inventory-umum/edit/:id" element={<EditBarangPage />} />
              <Route path="logistik-inventory" element={<LogistikInventoryPage />} />
              <Route path="logistik-inventory/tambah" element={<LogistikFormBarangPage />} />
              <Route path="logistik-inventory/edit/:id" element={<LogistikEditBarangPage />} />
              <Route path="berita-acara" element={<BeritaAcaraPage />} />
              <Route path="berita-acara/bam" element={<BAMPage />} />
              <Route path="berita-acara/bauf" element={<BAUFPage />} />
              <Route path="berita-acara/bast" element={<BASTPage />} />
              <Route path="berita-acara/sppd" element={<SPPDPage />} />
              <Route path="berita-acara/sph" element={<SPHPage />} />
              <Route path="berita-acara/po" element={<POPage />} />
              <Route path="berita-acara/invoice" element={<InvoicePage />} />
              <Route path="berita-acara/service-report" element={<GeneratePDFPage user={user} />} />
              <Route path="target" element={<TargetPage />} />
              <Route path="pembelian" element={<PembelianPage />} />
              <Route path="rfi" element={<RfiFormPage />} />
              <Route path="work-checklist/:type" element={<WorkChecklistFormPage />} />
              <Route path="daily-report" element={<DailyReportFormPage />} />
              <Route path="buat-pdf" element={<Navigate to="/super_admin/berita-acara/service-report" replace />} />
            </Route>

            <Route path="projek-kerja" element={<ProjekKerjaPage />} />
            <Route path="projek-kerja/foto/:id/*" element={<FotoProjekPage />} />
            <Route path="projek-kerja/edit/:id" element={<EditProjekKerjaPage />} />
            <Route path="projek-kerja/berita-acara/:projekId" element={<BeritaAcaraPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/bam" element={<BAMPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/bauf" element={<BAUFPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/bast" element={<BASTPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/sppd" element={<SPPDPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/sph" element={<SPHPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/po" element={<POPage />} />
            <Route path="projek-kerja/berita-acara/:projekId/invoice" element={<InvoicePage />} />
            <Route path="projek-kerja/berita-acara/:projekId/service-report" element={<GeneratePDFPage user={user} />} />

            <Route
              path="profile"
              element={<Profile user={user} logout={logout} />}
            />

            <Route path="settings" element={<SettingsPage />} />

            {/* Fallback harus absolute biar tidak jadi /.../dashboard/dashboard */}
            <Route path="*" element={<Navigate to="/super_admin/dashboard" replace />} />
            </Routes>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

/* ================= DASHBOARD ================= */

let cachedSuperAdminProjek = null;

const Dashboard = ({ user, windowWidth }) => {
  const { language } = useI18n();
  const tr = (id, en) => (language === "en" ? en : id);
  const { divisis, allDivisis, refreshDivisis } = useDivisis();
  const [divisiModal, setDivisiModal] = useState({
    open: false,
    mode: "create",
    divisi: null,
  });
  const [projek, setProjek] = useState(() => cachedSuperAdminProjek || []);
  const [loading, setLoading] = useState(() => cachedSuperAdminProjek === null);

  const [showDesc, setShowDesc] = useState(false);
  const [descText, setDescText] = useState("");
  const [editDesc, setEditDesc] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [barangText, setBarangText] = useState("");

  const [search, setSearch] = useState("");
  const [filterDivisi, setFilterDivisi] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [page, setPage] = useState(0);
  const itemsPerPage = 5;

  const navigate = useNavigate();

  const basePath =
    user?.role === "super_admin"
      ? "/super_admin"
      : "/admin";

  const actionIconBtn =
    "inline-flex items-center justify-center rounded-lg p-2 transition";

  const loadData = async () => {
    try {
      // Super Admin melihat semua data, Admin hanya melihat data divisi sendiri
      const res = await axios.get("/projek-kerja");

      let data = res.data?.data ?? res.data ?? [];
      if (!Array.isArray(data)) {
        data = [];
      }

      // Admin hanya melihat data divisi sendiri
      if (user?.role !== "super_admin") {
        data = data.filter(p => p.divisi === user?.divisi);
      }

      cachedSuperAdminProjek = data;
      setProjek(data);
    } catch (err) {
      console.error("Dashboard load error:", err);
      if (!cachedSuperAdminProjek) setProjek([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onDivisiRenamed = () => loadData();
    window.addEventListener("hsr-divisi-renamed", onDivisiRenamed);
    return () => window.removeEventListener("hsr-divisi-renamed", onDivisiRenamed);
  }, [user]);

  /* ================= DELETE ================= */
  const handleDelete = async (id) => {
    if (!window.confirm(language === "en" ? "Are you sure you want to delete this project?" : "Yakin ingin menghapus projek ini?")) return;

    try {
      await axios.delete(`/projek-kerja/${id}`);
      setProjek(prev => prev.filter(p => p.id !== id));
    } catch {
      alert(language === "en" ? "Failed to delete data" : "Gagal menghapus data");
    }
  };

  /* ================= UPDATE DESKRIPSI ================= */
  const handleUpdateDesc = async () => {
    try {
      await axios.patch(`/projek-kerja/${selectedId}/deskripsi`, {
        problem_description: descText
      });

      setProjek(prev =>
        prev.map(p =>
          p.id === selectedId
            ? { ...p, problem_description: descText }
            : p
        )
      );

      setEditDesc(false);
      setShowDesc(false);
    } catch (err) {
      console.log(err.response);
      alert(language === "en" ? "Failed to update description" : "Gagal update deskripsi");
    }
  };

  const filteredProjek = projek.filter(item => {
    const text =
      (item.jenis_pekerjaan || "") +
      (item.karyawan || "") +
      (item.alamat || "");

    const matchSearch =
      text.toLowerCase().includes(search.toLowerCase());

    const matchDivisi =
      filterDivisi ? item.divisi === filterDivisi : true;

    const matchStatus =
      filterStatus ? item.status === filterStatus : true;

    return matchSearch && matchDivisi && matchStatus;
  });

  const startIndex = page * itemsPerPage;
  const paginatedProjek = filteredProjek.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const total = projek.length;
  const statusSummary = useMemo(() => {
    const counter = new Map();
    projek.forEach((item) => {
      const label = String(item?.status || "Tanpa Status").trim() || "Tanpa Status";
      counter.set(label, (counter.get(label) || 0) + 1);
    });

    // Status yang WAJIB selalu tampil di Ringkasan, meskipun count = 0.
    const alwaysShow = ["Dibuat", "Persiapan", "Proses Pekerjaan", "Editing", "Invoicing", "Selesai"];
    // Status tambahan yang hanya tampil bila ada datanya.
    const extraOnIfExist = ["Barang sudah siap", "Terlambat"];

    const result = alwaysShow.map((label) => ({
      label,
      count: counter.get(label) || 0,
    }));

    extraOnIfExist.forEach((label) => {
      if ((counter.get(label) || 0) > 0) {
        result.push({ label, count: counter.get(label) });
      }
    });

    return result;
  }, [projek]);

  const displayStatus = (status) => {
    const map = {
      Dibuat: "Created",
      Persiapan: "Preparation",
      "Proses Pekerjaan": "Work In Progress",
      Proses: "In Progress",
      Editing: "Editing",
      Invoicing: "Invoicing",
      Selesai: "Completed",
      Terlambat: "Delayed",
      "Barang sudah siap": "Items Ready",
      "Tanpa Status": "No Status",
    };
    return language === "en" ? (map[status] || status) : status;
  };

  // Tentukan ukuran berdasarkan windowWidth
  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth < 1024;
  const isDesktop = windowWidth >= 1024;

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <DashboardWelcome
        greeting={language === "en" ? "Welcome" : "Selamat Datang"}
        name={user?.name}
      />

      <DashboardSurface className="p-4 sm:p-5 md:p-6 lg:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <DashboardSectionHeading
            className="!mb-0"
            title={language === "en" ? "Divisions" : "Divisi"}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setDivisiModal({ open: true, mode: "edit", divisi: divisis[0] || null })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-700 cursor-pointer"
            >
              <Settings2 size={15} className="text-indigo-600" />
              <span>{tr("Atur Modul Divisi", "Configure Modules")}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setDivisiModal({ open: true, mode: "create", divisi: null })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 cursor-pointer"
            >
              <Plus size={15} />
              <span>{tr("Tambah Divisi Baru", "Add New Division")}</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
          {divisis.map((div) => (
            <DivisiCard
              key={div.slug}
              title={language === "en" ? `${div.name} Division` : `Divisi ${div.name}`}
              image={div.card_image || "/images/IT Card.webp"}
              count={
                projek.filter(
                  (p) =>
                    String(p.divisi || "").toLowerCase().trim() ===
                    String(div.name || "").toLowerCase().trim()
                ).length
              }
              moduleCount={Array.isArray(div.modules) ? div.modules.length : 0}
              to={`${basePath}/${div.slug}`}
              onEditModules={() =>
                setDivisiModal({ open: true, mode: "edit", divisi: div })
              }
              isMobile={isMobile}
              language={language}
            />
          ))}
        </div>
      </DashboardSurface>

      <DashboardSurface className="p-4 sm:p-5 md:p-6 lg:p-8">
        <DashboardSectionHeading
          title={language === "en" ? "Status summary" : "Ringkasan status"}
          subtitle={tr("Ringkasan pekerjaan berdasarkan semua status yang aktif.", "Work summary based on all active statuses.")}
        />

        <div className="grid [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))] gap-3 sm:gap-4 md:gap-5">
          <DashboardSummaryCard title={tr("Total Tugas", "Total Tasks")} value={total} icon={<ListTodo size={isMobile ? 16 : 20} />} color="blue" isMobile={isMobile} />
          {statusSummary.map((status) => (
            <DashboardSummaryCard
              key={status.label}
              title={displayStatus(status.label)}
              value={status.count}
              icon={
                status.label === "Selesai" ? <CheckCircle size={isMobile ? 16 : 20} />
                  : status.label === "Barang sudah siap" ? <Package size={isMobile ? 16 : 20} />
                    : (status.label.includes("Proses") || status.label === "Proses") ? <Clock size={isMobile ? 16 : 20} />
                      : status.label === "Terlambat" ? <AlertTriangle size={isMobile ? 16 : 20} />
                        : <Activity size={isMobile ? 16 : 20} />
              }
              color={
                status.label === "Selesai" ? "green"
                  : status.label === "Barang sudah siap" ? "blue"
                    : (status.label.includes("Proses") || status.label === "Proses") ? "yellow"
                      : status.label === "Terlambat" ? "red"
                        : "blue"
              }
              isMobile={isMobile}
            />
          ))}
        </div>
      </DashboardSurface>

      <BiayaDashboardPanel user={user} showInput={true} />

      <DashboardSurface className="p-4 sm:p-5 md:p-6 lg:p-8">
        <DashboardSectionHeading title={language === "en" ? "Work activity" : "Aktivitas pekerjaan"} />

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-4 mb-3 sm:mb-4 md:mb-5 lg:mb-6">
          <input
            type="text"
            placeholder="Cari..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 sm:w-56 md:w-64 sm:px-4"
          />

          <div className="flex w-full flex-col gap-2 xs:flex-row sm:w-auto sm:flex-row">
            <select
              value={filterDivisi}
              onChange={(e) => setFilterDivisi(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/20 sm:w-36 md:w-40 sm:px-4"
            >
              <option value="">Semua Divisi</option>
              {divisis.map((d) => (
                <option key={d.slug} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/20 sm:w-36 md:w-40 sm:px-4"
            >
              <option value="">Semua Status</option>
              <option value="Proses">Proses</option>
              <option value="Barang sudah siap">{tr("Barang sudah siap", "Items Ready")}</option>
              <option value="Selesai">Selesai</option>
              <option value="Terlambat">Terlambat</option>
            </select>
          </div>
        </div>

        {/* TABLE - Tampilan Desktop (≥ 1024px) - SAMA DENGAN TABEL PROJEK KERJA */}
        {isDesktop && (
          <div className="w-full overflow-x-auto rounded-xl border border-slate-200/80">
            <div className="inline-block min-w-full align-middle">
              <table className="min-w-full text-sm" style={{ minWidth: "1100px", tableLayout: "fixed" }}>
                <thead className="border-b border-slate-200 bg-slate-50/95 text-slate-600">
                  <tr className="text-left bg-slate-50/95">
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "90px" }}>
                      <Building size={16} className="inline mr-1 text-gray-400" /> {tr("Divisi", "Division")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ minWidth: "220px" }}>
                      <Briefcase size={16} className="inline mr-1 text-gray-400" /> {tr("Tugas", "Task")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "150px" }}>
                      <User size={16} className="inline mr-1 text-gray-400" /> {tr("Karyawan", "Employee")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "180px" }}>
                      <MapPin size={16} className="inline mr-1 text-gray-400" /> {tr("Lokasi", "Location")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "110px" }}>
                      <Calendar size={16} className="inline mr-1 text-gray-400" /> {tr("Tanggal", "Date")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "110px" }}>
                      <FileText size={16} className="inline mr-1 text-gray-400" /> {tr("Deskripsi", "Description")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "100px" }}>
                      <ShoppingCart size={16} className="inline mr-1 text-gray-400" /> {tr("Barang", "Items")}
                    </th>
                    <th className="p-2.5 font-semibold whitespace-nowrap" style={{ width: "140px" }}>
                      <Activity size={16} className="inline mr-1 text-gray-400" /> {tr("Status", "Status")}
                    </th>
                    <th className="p-2.5 font-semibold text-center whitespace-nowrap" style={{ width: "130px" }}>
                      <Settings size={16} className="inline mr-1 text-gray-400" /> {tr("Aksi", "Actions")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProjek.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-sm text-slate-500">
                        {tr("Tidak ada data yang ditemukan", "No data found")}
                      </td>
                    </tr>
                  ) : (
                    paginatedProjek.map((item) => {
                      const divisiFlow = Array.isArray(item.divisi_flow) && item.divisi_flow.length > 0
                        ? item.divisi_flow
                        : [item.divisi || "-"];
                      const currentDivVal = String(item.divisi || "").toLowerCase().trim();
                      const karyawanRows = buildDashboardKaryawanRows(item);
                      const currentKaryawan = getDashboardCurrentKaryawan(item);

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 bg-white transition hover:bg-slate-50/70"
                        >
                          <td className="p-2.5">
                            <select
                              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow-sm outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-500/20"
                              value={currentDivVal}
                              title={tr("Divisi yang pernah terlibat (klik untuk lihat)", "Divisions involved")}
                              onChange={(e) => {
                                e.target.value = currentDivVal;
                              }}
                            >
                              {divisiFlow.map((d, idx) => (
                                <option key={`${d}-${idx}`} value={String(d || "").toLowerCase().trim()}>
                                  {d || "-"}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5">
                            <Link
                              to={`${basePath}/projek-kerja/foto/${item.id}`}
                              className="block w-full truncate text-left font-medium text-slate-800 transition hover:text-indigo-600 hover:underline"
                              title={tr("Buka halaman dokumen projek", "Open project document page")}
                            >
                              {item.jenis_pekerjaan}
                            </Link>
                          </td>
                          <td className="p-2.5">
                            {karyawanRows.length <= 1 ? (
                              <span className="block truncate">
                                {karyawanRows[0]
                                  ? karyawanRows[0].isInvite
                                    ? `${karyawanRows[0].display} (Invite)`
                                    : karyawanRows[0].display
                                  : currentKaryawan || "-"}
                              </span>
                            ) : (
                              <select
                                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs shadow-sm outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-500/20"
                                value={currentKaryawan}
                                onChange={(e) => {
                                  e.target.value = currentKaryawan;
                                }}
                                title={tr("Karyawan yang terlibat di project", "Employees involved in project")}
                              >
                                {karyawanRows.map((row, idx) => (
                                  <option key={`${row.display}-${idx}`} value={row.display}>
                                    {row.isInvite ? `${row.display} (Invite)` : row.display}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="p-2.5 truncate">{item.alamat || "-"}</td>
                          <td className="p-2.5 whitespace-nowrap">
                            {item.start_date ? new Date(item.start_date).toLocaleDateString("id-ID") : "-"}
                          </td>
                          <td className="p-2.5">
                            {item.problem_description ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedId(item.id);
                                  setDescText(item.problem_description || "");
                                  setEditDesc(false);
                                  setShowDesc(true);
                                }}
                                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                                title={language === "en" ? "View description" : "Lihat deskripsi"}
                              >
                                <Eye size={14} aria-hidden />
                              </button>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="p-2.5">
                            {item.barang_dibeli ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBarangText(item.barang_dibeli || "");
                                  setShowBarangModal(true);
                                }}
                                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                                title={tr("Lihat barang dibeli", "View purchased items")}
                              >
                                <Eye size={14} aria-hidden />
                              </button>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <span className={projekActivityStatusPillClass(item.status)}>
                              {displayStatus(item.status)}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center justify-center gap-1">
                              {item.file_url && (
                                <a
                                  href={item.file_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`${actionIconBtn} text-sky-600 hover:bg-sky-50`}
                                  title="Download"
                                >
                                  <Download size={18} />
                                </a>
                              )}
                              <Link
                                to={`${basePath}/projek-kerja/foto/${item.id}`}
                                className={`${actionIconBtn} text-slate-600 hover:bg-slate-50`}
                                title="Foto Projek"
                              >
                                <FileText size={18} />
                              </Link>
                              <button
                                onClick={() => handleDelete(item.id)}
                                className={`${actionIconBtn} text-red-600 hover:bg-red-50`}
                                title="Hapus"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TABLE - Tampilan Mobile/Tablet (< 1024px) - HANYA ICON, TANPA TEKS */}
        {!isDesktop && (
          <div className="space-y-3 sm:space-y-4">
            {paginatedProjek.map(item => (
              <div key={item.id} className="bg-white border border-gray-200 rounded-xl p-3 sm:p-4 shadow-sm">
                <div className="flex justify-between items-start gap-2 mb-2 sm:mb-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-semibold text-gray-500 uppercase">{item.divisi}</span>
                    <h4 className="font-medium text-sm sm:text-base mt-1">{item.jenis_pekerjaan}</h4>
                  </div>
                  <span className={projekActivityStatusPillClass(item.status)}>
                    {displayStatus(item.status)}
                  </span>
                </div>

                <div className="space-y-1 sm:space-y-2 text-xs sm:text-sm mb-3 sm:mb-4">
                  <div className="flex items-center gap-2 text-gray-600">
                    <User size={12} />
                    <span>{item.karyawan}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin size={12} />
                    <span className="truncate">{item.alamat}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <Calendar size={12} />
                    <span>{new Date(item.start_date).toLocaleDateString("id-ID")}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-1 pt-2 sm:pt-3 border-t border-gray-100">
                  <button
                    onClick={() => {
                      setSelectedId(item.id);
                      setDescText(item.problem_description || "");
                      setEditDesc(false);
                      setShowDesc(true);
                    }}
                    className={`${actionIconBtn} text-slate-600 hover:bg-slate-50`}
                    title="Lihat Deskripsi"
                  >
                    <Eye size={18} />
                  </button>

                  {item.file_url && (
                    <a
                      href={item.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className={`${actionIconBtn} text-sky-600 hover:bg-sky-50`}
                      title="Download"
                    >
                      <Download size={18} />
                    </a>
                  )}

                  <Link
                    to={`${basePath}/projek-kerja/foto/${item.id}`}
                    className={`${actionIconBtn} text-slate-600 hover:bg-slate-50`}
                    title="Foto Projek"
                  >
                    <FileText size={18} />
                  </Link>

                  <button
                    onClick={() => handleDelete(item.id)}
                    className={`${actionIconBtn} text-red-600 hover:bg-red-50`}
                    title="Hapus"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                {/* INFO TAMBAHAN - TAMPILKAN JIKA TIDAK ADA FILE */}
                {!item.file_url && (
                  <div className="text-xs text-gray-400 mt-2 text-center">
                    *Tidak ada file download
                  </div>
                )}
              </div>
            ))}

            {paginatedProjek.length === 0 && (
              <div className="text-center py-6 sm:py-8 text-gray-500 text-sm">
                Tidak ada data yang ditemukan
              </div>
            )}
          </div>
        )}

        {/* PAGINATION */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-4 mt-4 sm:mt-5 md:mt-6">
          <div className="text-xs sm:text-sm text-gray-600 order-2 sm:order-1">
            {startIndex + 1} - {Math.min(startIndex + itemsPerPage, filteredProjek.length)} dari {filteredProjek.length}
          </div>

          <div className="flex gap-2 sm:gap-3 order-1 sm:order-2">
            <button
              onClick={() => setPage(prev => Math.max(prev - 1, 0))}
              disabled={page === 0}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm transition ${page === 0
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-gray-200 hover:bg-gray-300'
                }`}
            >
              ← Prev
            </button>

            <button
              onClick={() => setPage(prev =>
                startIndex + itemsPerPage < filteredProjek.length ? prev + 1 : prev
              )}
              disabled={startIndex + itemsPerPage >= filteredProjek.length}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm transition ${startIndex + itemsPerPage >= filteredProjek.length
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-gray-200 hover:bg-gray-300'
                }`}
            >
              Next →
            </button>
          </div>
        </div>
      </DashboardSurface>

      <DeskripsiModal
        showDesc={showDesc}
        setShowDesc={setShowDesc}
        descText={descText}
        setDescText={setDescText}
        editDesc={editDesc}
        setEditDesc={setEditDesc}
        handleUpdateDesc={handleUpdateDesc}
        isMobile={isMobile}
      />

      {showBarangModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-3 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xl">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-800">
              <ShoppingCart size={20} className="text-indigo-600" />
              <span>{tr("Barang yang Dibeli", "Purchased Items")}</span>
            </h3>
            <p className="max-h-60 overflow-y-auto whitespace-pre-line text-sm text-slate-700">
              {barangText || "-"}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowBarangModal(false)}
                className="rounded-xl bg-slate-200 px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-300"
              >
                {tr("Tutup", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}

      <DivisiModuleModal
        isOpen={divisiModal.open}
        onClose={() => setDivisiModal((s) => ({ ...s, open: false }))}
        mode={divisiModal.mode}
        initialDivisi={divisiModal.divisi}
        divisis={allDivisis}
        onSuccess={() => refreshDivisis()}
      />
    </div>
  );
};

/* ================= DIVISI CARD ================= */
const DivisiCard = ({
  title,
  count,
  moduleCount,
  image,
  to,
  onClick,
  onEditModules,
  isMobile,
  language = "id",
}) => {
  const defaultImage = image || "/images/IT Card.webp";

  const innerContent = (
    <>
      <SkeletonImage
        src={defaultImage}
        alt={title}
        loading="lazy"
        decoding="async"
        wrapperClassName="h-36 sm:h-40 md:h-44 lg:h-48 xl:h-56 w-full"
        className="h-full w-full object-cover group-hover:scale-110 transition duration-500"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent"></div>

      {onEditModules && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEditModules();
          }}
          title={language === "en" ? "Edit division modules" : "Edit modul divisi"}
          className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-black/70 cursor-pointer"
        >
          <Settings2 size={12} />
          <span>
            {language === "en" ? "Modules" : "Modul"}
            {typeof moduleCount === "number" ? ` (${moduleCount})` : ""}
          </span>
        </button>
      )}

      <div className="absolute bottom-0 p-3 sm:p-4 md:p-5 lg:p-6 text-white">
        <h3 className="text-base sm:text-lg md:text-xl lg:text-2xl font-bold">{title}</h3>
        <p className="text-xs sm:text-xs md:text-sm mb-1 sm:mb-2">
          {language === "en" ? "Total" : "Total"} {count} {language === "en" ? "Tasks" : "Pekerjaan"}
        </p>
        <span className="inline-block bg-white/20 backdrop-blur-md hover:bg-white/30 transition px-2 sm:px-3 md:px-4 py-1 sm:py-1.5 md:py-2 rounded-lg sm:rounded-xl text-xs">
          {language === "en" ? "Open" : "Masuk"} →
        </span>
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="group relative block cursor-pointer overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-900/10 transition hover:-translate-y-1 hover:shadow-2xl sm:rounded-3xl sm:hover:-translate-y-2"
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <div
      onClick={onClick}
      className="group relative cursor-pointer overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-900/10 transition hover:-translate-y-1 hover:shadow-2xl sm:rounded-3xl sm:hover:-translate-y-2"
    >
      {innerContent}
    </div>
  );
};

/* ================= MODAL DESKRIPSI ================= */
const DeskripsiModal = ({
  showDesc,
  setShowDesc,
  descText,
  setDescText,
  editDesc,
  setEditDesc,
  handleUpdateDesc,
  isMobile
}) => {
  if (!showDesc) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-4">
      <div className="bg-white rounded-xl sm:rounded-2xl md:rounded-3xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-5 md:p-6 lg:p-8">
          <h2 className="text-lg sm:text-xl md:text-2xl font-bold mb-3 sm:mb-4 md:mb-6">
            Deskripsi Pekerjaan
          </h2>

          {!editDesc ? (
            <>
              <div className="text-gray-700 whitespace-pre-line text-sm sm:text-base md:text-lg max-h-60 overflow-y-auto">
                {descText || "-"}
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 mt-4 sm:mt-5 md:mt-8">
                <button
                  onClick={() => setEditDesc(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-medium transition order-2 sm:order-1 text-sm sm:text-base"
                >
                  Edit
                </button>
                <button
                  onClick={() => setShowDesc(false)}
                  className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl transition order-1 sm:order-2 text-sm sm:text-base"
                >
                  Tutup
                </button>
              </div>
            </>
          ) : (
            <>
              <textarea
                value={descText}
                onChange={(e) => setDescText(e.target.value)}
                className="w-full border border-gray-300 rounded-lg sm:rounded-xl md:rounded-2xl p-3 sm:p-4 h-32 sm:h-36 md:h-40 focus:ring-2 focus:ring-blue-400 outline-none text-sm sm:text-base"
              />

              <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 mt-4 sm:mt-5 md:mt-6">
                <button
                  onClick={handleUpdateDesc}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl transition order-2 sm:order-1 text-sm sm:text-base"
                >
                  Simpan
                </button>
                <button
                  onClick={() => setEditDesc(false)}
                  className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl transition order-1 sm:order-2 text-sm sm:text-base"
                >
                  Batal
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};