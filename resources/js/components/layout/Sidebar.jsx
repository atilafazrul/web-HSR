import React, { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Folder,
  User,
  ChevronDown,
  ChevronRight,
  Monitor,
  Wrench,
  BarChart3,
  Hammer,
  LogOut,
  Users,
  AlertTriangle,
  Wallet,
  Receipt,
  Truck,
  ShoppingCart,
  GraduationCap,
  FileText,
  CalendarCheck,
  ClipboardCheck,
  History as HistoryIcon,
  Settings,
} from "lucide-react";

import { useLocation, Link } from "react-router-dom";
import { useI18n } from "../../i18n/index.jsx";
import { useDivisis, getDivisiIcon } from "../../utils/divisiConfig.jsx";
import DivisiModuleModal from "../divisi/DivisiModuleModal.jsx";
import { Plus, Settings2 } from "lucide-react";

export default function Sidebar({
  user,
  sidebarOpen,
  setSidebarOpen,
  logout,
  isExpanded = true,
  setIsExpanded,
  navigate,
  role = "admin",
}) {
  const { t, language } = useI18n();
  const { divisis, allDivisis: allDivisisList, refreshDivisis } = useDivisis();
  const [divisiModalState, setDivisiModalState] = useState({
    open: false,
    mode: "create",
    divisi: null,
  });

  const location = useLocation();
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutConfirmRef = useRef(null);

  const [openDivisi, setOpenDivisi] = useState(() => {
    const saved = localStorage.getItem("sidebarDivisiOpen");
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem("sidebarDivisiOpen", JSON.stringify(openDivisi));
  }, [openDivisi]);

  useEffect(() => {
    if (!showLogoutConfirm) return;
    const onOutside = (e) => {
      if (logoutConfirmRef.current && !logoutConfirmRef.current.contains(e.target)) {
        setShowLogoutConfirm(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowLogoutConfirm(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showLogoutConfirm]);

  // Effect untuk mendeteksi resize window
  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const expanded = isExpanded;
  const isMobile = windowWidth < 1024;

  const isSuperAdmin = role === "super_admin";
  const isAdmin = role === "admin";
  const isUser = role === "user";

  const isActive = (path) => {
    return (
      location.pathname === path ||
      location.pathname.startsWith(path + "/")
    );
  };

  const basePath =
    user?.role === "super_admin"
      ? "/super_admin"
      : user?.role === "user"
        ? "/user"
        : "/admin";

  const allDivisis = divisis.map((d) => ({
    ...d,
    name: d.name,
    path: String(d.slug || d.name || "").toLowerCase(),
    icon: getDivisiIcon(d.icon_key, 18),
  }));

  const go = (path) => {
    navigate(path);
    if (isMobile) setSidebarOpen(false);
  };

  const currentDivisiPath = (user?.divisi || "service").toLowerCase();
  const isAnyDivisiActive = (divisiPath) => isActive(`${basePath}/${divisiPath}`);

  const fallbackDivisi = {
    name: user?.divisi || "Service",
    path: currentDivisiPath,
    icon: <Wrench size={18} />,
  };

  const divisiMenuItems = isSuperAdmin
    ? allDivisis
    : isAdmin || isUser
      ? [allDivisis.find((d) => d.path === currentDivisiPath) || fallbackDivisi]
      : [];

  const showDivisiMenu = divisiMenuItems.length > 0;
  const divisiSectionActive = divisiMenuItems.some((d) => isAnyDivisiActive(d.path));

  return (
    <>
      {/* MOBILE OVERLAY */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-[55]"
          onClick={() => setSidebarOpen && setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed z-[60] lg:z-30 top-0 left-0 h-svh lg:h-full
        ${expanded ? "w-64 md:w-72" : "w-20"}
        text-white flex flex-col justify-between
        transform transition-all duration-300 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        overflow-y-auto overflow-x-hidden`}
        style={{ backgroundColor: "#0f172a" }}
      >

        <div className="flex-1 flex flex-col min-h-0">
          {/* LOGO SECTION */}
          <div
            className="px-4 pb-6 flex justify-center"
            style={{ paddingTop: isMobile ? "max(3rem, calc(env(safe-area-inset-top, 0px) + 1.75rem))" : "1.5rem" }}
          >
            <div className="relative">
              <div className={`transition-all duration-300 ${expanded ? "opacity-100 w-auto" : "opacity-0 w-0 overflow-hidden"}`}>
                <img
                  src="/images/LOGO HSR.png"
                  alt="HSR"
                  className="h-10 md:h-12 object-contain"
                />
              </div>

              {!expanded && !isMobile && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <img
                    src="/images/LOGO HSR.png"
                    alt="HSR"
                    className="h-8 w-8 object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          {/* NAVIGATION MENU */}
          <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
            {/* ================= DASHBOARD ================= */}
            <Link
              to={`${basePath}/dashboard`}
              className="w-full text-left block"
              onClick={() => { if (isMobile) setSidebarOpen(false); }}
            >
              <SidebarItem
                icon={<LayoutDashboard size={18} />}
                text={t("dashboard", "Dashboard")}
                active={isActive(`${basePath}/dashboard`)}
                expanded={expanded}
                isMobile={isMobile}
              />
            </Link>

            {/* ================= KARYAWAN (SUPER ADMIN ONLY) ================= */}
            {isSuperAdmin && (
              <>
                <Link
                  to={`${basePath}/karyawan`}
                  className="w-full text-left block"
                  onClick={() => { if (isMobile) setSidebarOpen(false); }}
                >
                  <SidebarItem
                    icon={<Users size={18} />}
                    text={t("employee", "Karyawan")}
                    active={isActive(`${basePath}/karyawan`)}
                    expanded={expanded}
                    isMobile={isMobile}
                  />
                </Link>

                <Link
                  to={`${basePath}/rekap-akun`}
                  className="w-full text-left block"
                  onClick={() => { if (isMobile) setSidebarOpen(false); }}
                >
                  <SidebarItem
                    icon={<Wallet size={18} />}
                    text={t("expenseRecap", "Rekap Biaya Karyawan")}
                    active={isActive(`${basePath}/rekap-akun`)}
                    expanded={expanded}
                    isMobile={isMobile}
                  />
                </Link>

                <Link
                  to={`${basePath}/biaya-luar-projek`}
                  className="w-full text-left block"
                  onClick={() => { if (isMobile) setSidebarOpen(false); }}
                >
                  <SidebarItem
                    icon={<Receipt size={18} />}
                    text={t("offProjectCost", "Biaya Luar Projek")}
                    active={isActive(`${basePath}/biaya-luar-projek`)}
                    expanded={expanded}
                    isMobile={isMobile}
                  />
                </Link>
              </>
            )}

            {/* ================= REKAP BIAYA AKUN (ADMIN) ================= */}
            {isAdmin && (
              <Link
                to={`${basePath}/rekap-akun`}
                className="w-full text-left block"
                onClick={() => { if (isMobile) setSidebarOpen(false); }}
              >
                <SidebarItem
                  icon={<Wallet size={18} />}
                  text={t("expenseRecap", "Rekap Biaya Karyawan")}
                  active={isActive(`${basePath}/rekap-akun`)}
                  expanded={expanded}
                  isMobile={isMobile}
                />
              </Link>
            )}

            {/* ================= APPROVAL CUTI (SUPER ADMIN) ================= */}
            {isSuperAdmin && (
              <Link
                to={`${basePath}/cuti-approval`}
                className="w-full text-left block"
                onClick={() => { if (isMobile) setSidebarOpen(false); }}
              >
                <SidebarItem
                  icon={<ClipboardCheck size={18} />}
                  text={t("leaveApproval", "Approval Cuti")}
                  active={isActive(`${basePath}/cuti-approval`)}
                  expanded={expanded}
                  isMobile={isMobile}
                />
              </Link>
            )}

            {/* ================= PENGAJUAN CUTI (ADMIN ONLY) ================= */}
            {isAdmin && (
              <Link
                to={`${basePath}/cuti`}
                className="w-full text-left block"
                onClick={() => { if (isMobile) setSidebarOpen(false); }}
              >
                <SidebarItem
                  icon={<CalendarCheck size={18} />}
                  text={t("leaveRequest", "Pengajuan Cuti")}
                  active={isActive(`${basePath}/cuti`)}
                  expanded={expanded}
                  isMobile={isMobile}
                />
              </Link>
            )}

            {/* ================= DIVISI (SUPER ADMIN / ADMIN / USER) ================= */}
            {showDivisiMenu && (
              <div>
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => setOpenDivisi(!openDivisi)}
                >
                  <SidebarItem
                    icon={<Folder size={18} />}
                    text={t("division", "Divisi")}
                    active={divisiSectionActive}
                    expanded={expanded}
                    isMobile={isMobile}
                    rightIcon={
                      expanded ? (
                        openDivisi ? <ChevronDown size={16} /> : <ChevronRight size={16} />
                      ) : null
                    }
                  />
                </button>

                {openDivisi && (
                  <div className="mt-1 space-y-1">
                    {divisiMenuItems.map((d) => (
                      <Link
                        to={`${basePath}/${d.path}`}
                        className="w-full text-left block"
                        key={d.path}
                        onClick={() => { if (isMobile) setSidebarOpen(false); }}
                      >
                        <SidebarItem
                          icon={d.icon}
                          text={d.name}
                          active={isActive(`${basePath}/${d.path}`)}
                          expanded={expanded}
                          isMobile={isMobile}
                          indented
                        />
                      </Link>
                    ))}
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setDivisiModalState({ open: true, mode: "create", divisi: null })
                        }
                        className="w-full text-left block"
                      >
                        <SidebarItem
                          icon={<Plus size={16} className="text-indigo-400" />}
                          text={language === "en" ? "+ Add / Edit Division" : "+ Tambah / Atur Divisi"}
                          active={false}
                          expanded={expanded}
                          isMobile={isMobile}
                          indented
                        />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================= PROFILE ================= */}
            <Link
              to={`${basePath}/profile`}
              className="w-full text-left block"
              onClick={() => { if (isMobile) setSidebarOpen(false); }}
            >
              <SidebarItem
                icon={<User size={18} />}
                text={t("profile", "Profil")}
                active={isActive(`${basePath}/profile`)}
                expanded={expanded}
                isMobile={isMobile}
              />
            </Link>

            {/* ================= LOG AKTIVITAS (SUPER ADMIN) ================= */}
            {isSuperAdmin && (
              <Link
                to={`${basePath}/activity-log`}
                className="w-full text-left block"
                onClick={() => { if (isMobile) setSidebarOpen(false); }}
              >
                <SidebarItem
                  icon={<HistoryIcon size={18} />}
                  text={t("activityLog", "Log Aktivitas")}
                  active={isActive(`${basePath}/activity-log`)}
                  expanded={expanded}
                  isMobile={isMobile}
                />
              </Link>
            )}
          </nav>
        </div>

        {/* ================= BAWAH: PENGATURAN & LOGOUT ================= */}
        <div className="shrink-0 border-t border-slate-800 px-3 py-3 space-y-2">
          <Link
            to={`${basePath}/settings`}
            className="w-full text-left block"
            onClick={() => { if (isMobile) setSidebarOpen(false); }}
          >
            <SidebarItem
              icon={<Settings size={18} />}
              text={t("settings", "Pengaturan")}
              active={isActive(`${basePath}/settings`)}
              expanded={expanded}
              isMobile={isMobile}
            />
          </Link>

          <button
            onClick={() => {
              setShowLogoutConfirm(true);
            }}
            className="w-full bg-slate-700 hover:bg-slate-600 py-2.5 rounded-xl font-medium shadow transition-colors flex items-center justify-center gap-2"
          >
            <LogOut size={18} />
            {(expanded || isMobile) && <span>{t("logout", "Logout")}</span>}
          </button>
        </div>
      </aside>

      {/* ================= LOGOUT CONFIRM MODAL ================= */}
      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => !loggingOut && setShowLogoutConfirm(false)}
        >
          <div
            ref={logoutConfirmRef}
            className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />

            <div className="flex flex-col items-center px-6 pb-2 pt-7 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-100 shadow-inner ring-1 ring-indigo-100">
                <AlertTriangle size={30} className="text-indigo-600" strokeWidth={2} />
              </div>

              <h3 className="text-lg font-bold text-slate-800">
                {t("logoutConfirmTitle", "Confirm Logout")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                {t("logoutConfirmDesc", "Are you sure you want to log out?")}
              </p>
            </div>

            <div className="flex gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={loggingOut}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {t("cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (loggingOut) return;
                  setLoggingOut(true);
                  try {
                    await Promise.resolve(logout?.());
                  } finally {
                    setLoggingOut(false);
                    setShowLogoutConfirm(false);
                    if (isMobile) setSidebarOpen(false);
                  }
                }}
                disabled={loggingOut}
                className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loggingOut ? t("loggingOut", "Logging out...") : t("confirmLogout", "Yes, Logout")}
              </button>
            </div>
          </div>
        </div>
      )}

      {isSuperAdmin && (
        <DivisiModuleModal
          isOpen={divisiModalState.open}
          onClose={() => setDivisiModalState((s) => ({ ...s, open: false }))}
          mode={divisiModalState.mode}
          initialDivisi={divisiModalState.divisi}
          divisis={allDivisisList}
          onSuccess={() => refreshDivisis()}
        />
      )}
    </>
  );
}

/* ================= SIDEBAR ITEM ================= */
const SidebarItem = ({
  icon,
  text,
  active,
  expanded,
  indented = false,
  isMobile = false,
  rightIcon = null,
}) => {
  // Di mobile saat sidebar terbuka, selalu tampilkan teks
  const showText = expanded || isMobile;

  return (
    <div
      className={`relative flex items-center py-2.5 rounded-lg transition-all select-none
        ${active ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "hover:bg-slate-700 text-slate-100"}
        ${indented && showText ? "pl-8 pr-3" : "px-3"}
        ${!showText ? "justify-center" : ""}
        group`}
    >
      <span className={`flex-shrink-0 ${!showText ? 'mx-auto' : ''}`}>
        {icon}
      </span>

      {showText && (
        <span className="ml-3 truncate text-sm flex-1">
          {text}
        </span>
      )}

      {showText && rightIcon ? (
        <span className="ml-2 flex-shrink-0 opacity-90">
          {rightIcon}
        </span>
      ) : null}

      {/* Tooltip untuk collapsed state di desktop */}
      {!showText && !isMobile && (
        <div className="absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
          {text}
        </div>
      )}
    </div>
  );
};