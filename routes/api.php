<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\Request;

/* ================= MODEL ================= */
use App\Models\User;

/* ================= CONTROLLER ================= */
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProjekKerjaController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\FormPekerjaanController;
use App\Http\Controllers\BarangController;
use App\Http\Controllers\LogistikInventoryController;
use App\Http\Controllers\PembelianController;
use App\Http\Controllers\ServiceReportController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\BASTController;
use App\Http\Controllers\BAUFController;
use App\Http\Controllers\BAMController;
use App\Http\Controllers\BiayaLuarProjekController;
use App\Http\Controllers\DashboardBiayaController;
use App\Http\Controllers\SPPDController;
use App\Http\Controllers\SPHController;
use App\Http\Controllers\POController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\ScheduledBeritaAcaraController;
use App\Http\Controllers\CutiController;
use App\Http\Controllers\RfiController;
use App\Http\Controllers\WorkChecklistController;
use App\Http\Controllers\DailyReportController;
use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\DivisiController;


/*
|--------------------------------------------------------------------------
| PUBLIC API ROUTES (No Authentication Required)
|--------------------------------------------------------------------------
*/

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:30,1')->name('login');
Route::get('/divisis', [DivisiController::class, 'index'])->middleware('throttle:60,1');


/*
|--------------------------------------------------------------------------
| DOWNLOAD ROUTES - WITHOUT auth:sanctum (use token from query parameter)
|--------------------------------------------------------------------------
| 🔥 KRUSIAL: Route download harus di OUTSIDE middleware auth:sanctum
| agar tidak redirect ke login saat preview file
*/

Route::middleware('throttle:60,1')->group(function () {
    Route::get('/karyawan/{id}/ktp', [UserController::class, 'downloadKtp']);
    Route::get('/karyawan/{id}/kk', [UserController::class, 'downloadKk']);
    Route::get('/karyawan/{id}/akte', [UserController::class, 'downloadAkte']);
    Route::get('/karyawan/{id}/ijazah', [UserController::class, 'downloadIjazah']);
    Route::get('/karyawan/{id}/sertifikat', [UserController::class, 'downloadSertifikat']);
});


/*
|--------------------------------------------------------------------------
| PROTECTED API ROUTES (Authentication Required)
|--------------------------------------------------------------------------
*/

Route::middleware(['auth:sanctum', 'active', 'log.activity'])->group(function () {
    
    /*
    |--------------------------------------------------------------------------
    | AUTH API
    |--------------------------------------------------------------------------
    */
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);


    /*
    |--------------------------------------------------------------------------
    | PROFILE API
    |--------------------------------------------------------------------------
    */

    Route::get('/profile', function (Request $request) {
        $authUser = $request->user();
        $targetUserId = (int) ($request->query('user_id') ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk melihat profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        return response()->json([
            'success' => true,
            'user' => $user
        ]);
    });


    Route::put('/profile', function (Request $request) {
        $validated = $request->validate([
            'user_id' => 'nullable|integer',
            'nik' => 'nullable|string|max:20',
            'name' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:20',
            'no_telepon' => 'nullable|string|max:20',
            'alamat' => 'nullable|string',
            'tempat_lahir' => 'nullable|string',
            'tanggal_lahir' => 'nullable|date',
            'jenis_kelamin' => 'nullable|string',
            'agama' => 'nullable|string',
            'status_perkawinan' => 'nullable|string',
            'pekerjaan' => 'nullable|string',
            'golongan_darah' => 'nullable|string',
            'kontak_darurat_nama' => 'nullable|string',
            'kontak_darurat_hubungan' => 'nullable|string',
            'kontak_darurat_telepon' => 'nullable|string|max:20',
            'kontak_darurat_alamat' => 'nullable|string',
        ]);

        $authUser = $request->user();
        $targetUserId = (int) ($validated['user_id'] ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mengubah profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        // Siapkan data untuk update (hapus user_id dari array)
        $allowedKeys = [
            'nik', 'name', 'email', 'phone', 'no_telepon', 'alamat',
            'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama',
            'status_perkawinan', 'pekerjaan', 'golongan_darah',
            'kontak_darurat_nama', 'kontak_darurat_hubungan',
            'kontak_darurat_telepon', 'kontak_darurat_alamat',
        ];
        $updateData = array_filter($validated, function($key) use ($allowedKeys) {
            return in_array($key, $allowedKeys, true);
        }, ARRAY_FILTER_USE_KEY);

        // Update user
        $user->update($updateData);
        
        // Ambil data terbaru
        $user->refresh();

        return response()->json([
            'success' => true,
            'message' => 'Profile berhasil diupdate',
            'user' => $user
        ]);
    });


    Route::post('/profile/photo', function (Request $request) {
        $validated = $request->validate([
            'user_id' => 'nullable|integer',
            'photo' => 'required|image|max:2048'
        ]);

        $authUser = $request->user();
        $targetUserId = (int) ($validated['user_id'] ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mengubah foto profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        if ($user->profile_photo && Storage::disk('public')->exists($user->profile_photo)) {
            Storage::disk('public')->delete($user->profile_photo);
        }

        $path = $request->file('photo')->store('profile-photos', 'public');

        $user->profile_photo = $path;
        $user->save();

        return response()->json([
            'success' => true,
            'profile_photo' => $path
        ]);
    });


    Route::delete('/profile/photo', function (Request $request) {
        $authUser = $request->user();
        $targetUserId = (int) ($request->user_id ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk menghapus foto profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        if ($user->profile_photo && Storage::disk('public')->exists($user->profile_photo)) {
            Storage::disk('public')->delete($user->profile_photo);
        }

        $user->profile_photo = null;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Foto berhasil dihapus'
        ]);
    });

    Route::post('/profile/cover', function (Request $request) {
        $validated = $request->validate([
            'user_id' => 'nullable|integer',
            'cover' => 'required|image|max:6144'
        ]);

        $authUser = $request->user();
        $targetUserId = (int) ($validated['user_id'] ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mengubah background profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        if ($user->cover_photo && Storage::disk('public')->exists($user->cover_photo)) {
            Storage::disk('public')->delete($user->cover_photo);
        }

        $path = $request->file('cover')->store('cover-photos', 'public');

        $user->cover_photo = $path;
        $user->save();

        return response()->json([
            'success' => true,
            'cover_photo' => $path
        ]);
    });

    Route::delete('/profile/cover', function (Request $request) {
        $authUser = $request->user();
        $targetUserId = (int) ($request->user_id ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        if ($targetUserId !== (int) $authUser->id && !in_array($actorRole, ['super_admin', 'admin'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk menghapus background profil ini'
            ], 403);
        }

        $user = User::find($targetUserId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        if ($user->cover_photo && Storage::disk('public')->exists($user->cover_photo)) {
            Storage::disk('public')->delete($user->cover_photo);
        }

        $user->cover_photo = null;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Background cover berhasil dihapus'
        ]);
    });

    Route::put('/profile/password', function (Request $request) {
        $authUser = $request->user();
        $targetUserId = (int) ($request->input('user_id') ?? $authUser->id);

        $actorRole = strtolower(str_replace([' ', '-'], '_', trim((string) ($authUser->role ?? ''))));
        $isSuperAdmin = $actorRole === 'super_admin';
        $isOwnProfile = $targetUserId === (int) $authUser->id;

        if (!$isOwnProfile && !$isSuperAdmin) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mereset password akun ini'
            ], 403);
        }

        $user = User::find($targetUserId);
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        $rules = [
            'password' => 'required|string|min:6|confirmed',
        ];

        // Jika bukan superadmin, atau jika superadmin memasukkan current_password, lakukan verifikasi
        if (!$isSuperAdmin || $request->filled('current_password')) {
            $rules['current_password'] = 'required';
        }

        $validated = $request->validate($rules, [
            'password.required' => 'Password baru wajib diisi',
            'password.min' => 'Password baru minimal 6 karakter',
            'password.confirmed' => 'Konfirmasi password baru tidak cocok',
            'current_password.required' => 'Password saat ini wajib diisi',
        ]);

        if (isset($rules['current_password'])) {
            if (!Hash::check($request->current_password, $user->password)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Password saat ini tidak sesuai'
                ], 422);
            }
        }

        $user->password = $validated['password'];
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diperbarui'
        ]);
    });


    /*
    |--------------------------------------------------------------------------
    | HRD - KARYAWAN
    |--------------------------------------------------------------------------
    */

    Route::get('/karyawan', [UserController::class, 'index']);
    Route::get('/karyawan/{id}', [UserController::class, 'show']);
    Route::post('/karyawan', [UserController::class, 'store']);
    Route::put('/karyawan/{id}', [UserController::class, 'update']);
    Route::patch('/karyawan/{id}/status', [UserController::class, 'toggleActive']);
    Route::delete('/karyawan/{id}', [UserController::class, 'destroy']);


    /*
    |--------------------------------------------------------------------------
    | DOKUMEN KARYAWAN - DELETE FILE (untuk multiple files)
    |--------------------------------------------------------------------------
    */

    // 🔥 DELETE FILE (untuk multiple files) - tetap di dalam auth:sanctum
    Route::post('/karyawan/{id}/delete-file', [UserController::class, 'deleteFile']);

    /*
    |--------------------------------------------------------------------------
    | NOTIFICATIONS
    |--------------------------------------------------------------------------
    */

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::put('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::put('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy']);
    Route::delete('/notifications', [NotificationController::class, 'destroyAll']);


    /*
    |--------------------------------------------------------------------------
    | INVENTORY BARANG
    |--------------------------------------------------------------------------
    */

    Route::get('/barang', [BarangController::class, 'index']);
    Route::get('/barang/{id}', [BarangController::class, 'show']);
    Route::post('/barang', [BarangController::class, 'store']);

    Route::match(['put','patch'], '/barang/{id}', [
        BarangController::class,
        'update'
    ]);

    Route::delete('/barang/{id}', [
        BarangController::class,
        'destroy'
    ]);


    /*
    |--------------------------------------------------------------------------
    | INVENTORY LOGISTIK
    |--------------------------------------------------------------------------
    */

    Route::get('/logistik-inventory', [LogistikInventoryController::class, 'index']);
    Route::get('/logistik-inventory/{id}', [LogistikInventoryController::class, 'show']);
    Route::post('/logistik-inventory', [LogistikInventoryController::class, 'store']);

    Route::match(['put','patch'], '/logistik-inventory/{id}', [
        LogistikInventoryController::class,
        'update'
    ]);

    Route::delete('/logistik-inventory/{id}', [
        LogistikInventoryController::class,
        'destroy'
    ]);


    /*
    |--------------------------------------------------------------------------
    | PEMBELIAN PURCHASING
    |--------------------------------------------------------------------------
    */

    Route::get('/pembelian', [PembelianController::class, 'index']);
    Route::get('/pembelian/{id}', [PembelianController::class, 'show']);
    Route::post('/pembelian', [PembelianController::class, 'store']);

    Route::match(['put','patch'], '/pembelian/{id}', [
        PembelianController::class,
        'update'
    ]);

    Route::delete('/pembelian/{id}', [
        PembelianController::class,
        'destroy'
    ]);


    /*
    |--------------------------------------------------------------------------
    | BIAYA DASHBOARD (DI LUAR PROJEK)
    |--------------------------------------------------------------------------
    */
    Route::get('/dashboard-biaya', [DashboardBiayaController::class, 'index']);
    Route::get('/dashboard-biaya/laporan', [BiayaLuarProjekController::class, 'index']);
    Route::get('/dashboard-biaya/laporan/export', [BiayaLuarProjekController::class, 'export']);
    Route::patch('/dashboard-biaya/{id}/divisi', [BiayaLuarProjekController::class, 'updateDivisi']);
    Route::get('/dashboard-biaya/daftar-divisi', [DashboardBiayaController::class, 'daftarDivisi']);
    Route::get('/dashboard-biaya/summary', [DashboardBiayaController::class, 'summary']);
    Route::get('/dashboard-biaya/summary-per-divisi', [DashboardBiayaController::class, 'summaryPerDivisi']);
    Route::post('/dashboard-biaya', [DashboardBiayaController::class, 'store']);
    Route::patch('/dashboard-biaya/{id}', [DashboardBiayaController::class, 'update']);
    Route::post('/dashboard-biaya/batch-lunas', [DashboardBiayaController::class, 'batchLunas']);
    Route::delete('/dashboard-biaya/{id}', [DashboardBiayaController::class, 'destroy']);
    Route::get('/dashboard-biaya/rekap-per-akun', [DashboardBiayaController::class, 'rekapPerAkun']);
    Route::get('/dashboard-biaya/search-akun', [DashboardBiayaController::class, 'searchAkun']);
    Route::get('/dashboard-biaya/rekap-detail-akun', [DashboardBiayaController::class, 'rekapDetailAkun']);
    Route::get('/dashboard-biaya/export-kas', [DashboardBiayaController::class, 'exportKas']);

    /*
    |--------------------------------------------------------------------------
    | PROJEK KERJA
    |--------------------------------------------------------------------------
    */

    Route::get('/projek-kerja', [ProjekKerjaController::class, 'index']);

    Route::post('/projek-kerja', [ProjekKerjaController::class, 'store']);

    Route::patch('/projek-kerja/{id}/status', [
        ProjekKerjaController::class,
        'updateStatus'
    ]);

    Route::patch('/projek-kerja/{id}/deskripsi', [
        ProjekKerjaController::class,
        'updateDescription'
    ]);

    Route::patch('/projek-kerja/{id}/uang', [
        ProjekKerjaController::class,
        'updateUang'
    ]);
    // Multipart upload foto memakai POST (+ _method PATCH di FormData)
    Route::post('/projek-kerja/{id}/uang', [
        ProjekKerjaController::class,
        'updateUang'
    ]);
    Route::patch('/projek-kerja/{id}/lunas', [
        ProjekKerjaController::class,
        'setLunas'
    ]);
    Route::patch('/projek-kerja/{id}/nominal-po', [
        ProjekKerjaController::class,
        'updateNominalPo'
    ]);
    Route::delete('/projek-kerja/{id}/nominal-po-items/{itemId}', [
        ProjekKerjaController::class,
        'destroyNominalPoItem'
    ]);
    Route::patch('/projek-kerja/{id}/biaya-item-lunas', [
        ProjekKerjaController::class,
        'updateBiayaItemLunas'
    ]);
    Route::patch('/projek-kerja/{id}/archive', [
        ProjekKerjaController::class,
        'archive'
    ]);
    Route::patch('/projek-kerja/{id}/unarchive', [
        ProjekKerjaController::class,
        'unarchive'
    ]);

    Route::get('/projek-kerja/{id}/export-biaya', [
        ProjekKerjaController::class,
        'exportBiayaCsv',
    ]);

    // Tambahkan route untuk update data projek secara keseluruhan
    Route::put('/projek-kerja/{id}', [ProjekKerjaController::class, 'update']);


    /*
    |--------------------------------------------------------------------------
    | FOTO PROJEK
    |--------------------------------------------------------------------------
    */

    Route::get('/projek-kerja/{id}/photos', [
        ProjekKerjaController::class,
        'getPhotos'
    ]);

    Route::post('/projek-kerja/{id}/add-photo', [
        ProjekKerjaController::class,
        'addPhoto'
    ]);

    Route::delete('/projek-kerja/photo/{id}', [
        ProjekKerjaController::class,
        'deletePhoto'
    ]);


    /*
    |--------------------------------------------------------------------------
    | FILE / DOKUMEN PROJEK
    |--------------------------------------------------------------------------
    */

    Route::get('/projek-kerja/{id}/files', [
        ProjekKerjaController::class,
        'getFiles'
    ]);

    Route::get('/projek-kerja/{id}/folders', [
        ProjekKerjaController::class,
        'getMediaFolders'
    ]);

    Route::post('/projek-kerja/{id}/folders', [
        ProjekKerjaController::class,
        'createMediaFolder'
    ]);

    Route::patch('/projek-kerja/{id}/folders', [
        ProjekKerjaController::class,
        'updateMediaFolder'
    ]);

    Route::delete('/projek-kerja/{id}/folders', [
        ProjekKerjaController::class,
        'deleteMediaFolder'
    ]);

    Route::post('/projek-kerja/{id}/add-file', [
        ProjekKerjaController::class,
        'addFile'
    ]);

    Route::patch('/projek-kerja/file/{id}', [
        ProjekKerjaController::class,
        'renameFile'
    ]);

    Route::delete('/projek-kerja/file/{id}', [
        ProjekKerjaController::class,
        'deleteFile'
    ]);


    /*
    |--------------------------------------------------------------------------
    | DETAIL PROJECT
    |--------------------------------------------------------------------------
    */

    Route::get('/projek-kerja/{id}', [
        ProjekKerjaController::class,
        'show'
    ]);


    /*
    |--------------------------------------------------------------------------
    | DELETE PROJECT
    |--------------------------------------------------------------------------
    */

    Route::delete('/projek-kerja/{id}', [
        ProjekKerjaController::class,
        'destroy'
    ]);


    /*
    |--------------------------------------------------------------------------
    | FORM → PDF
    |--------------------------------------------------------------------------
    */

    Route::post('/form-pekerjaan/pdf', [
        FormPekerjaanController::class,
        'generatePdf'
    ]);


    /*
    |--------------------------------------------------------------------------
    | SERVICE REPORT
    |--------------------------------------------------------------------------
    */

    Route::get('/service-reports', [ServiceReportController::class, 'index']);
    Route::get('/service-reports/{id}', [ServiceReportController::class, 'show']);

    Route::post('/service-reports', [ServiceReportController::class, 'store']);

    Route::put('/service-reports/{id}', [ServiceReportController::class, 'update']);

    Route::delete('/service-reports/{id}', [ServiceReportController::class, 'destroy']);

    Route::get('/service-reports/{id}/pdf', [
        ServiceReportController::class,
        'generatePDF'
    ]);


    /*
    |--------------------------------------------------------------------------
    | BAST PDF
    |--------------------------------------------------------------------------
    */

    Route::get('/bast/next-nomor', [
        BASTController::class,
        'getNextNomorSurat'
    ]);

    Route::get('/bast/history', [
        BASTController::class,
        'getHistory'
    ]);

    Route::post('/bast/pdf', [
        BASTController::class,
        'generatePDF'
    ]);

    Route::get('/bast/{id}', [
        BASTController::class,
        'show'
    ]);

    Route::put('/bast/{id}', [
        BASTController::class,
        'update'
    ]);

    Route::get('/bast/{id}/pdf', [
        BASTController::class,
        'regeneratePDF'
    ]);

    Route::delete('/bast/{id}', [
        BASTController::class,
        'destroy'
    ]);


    /*
    |--------------------------------------------------------------------------
    | BAUF PDF
    |--------------------------------------------------------------------------
    */

    Route::get('/bauf/next-nomor', [
        BAUFController::class,
        'getNextNomorSurat'
    ]);

    Route::get('/bauf/history', [
        BAUFController::class,
        'getHistory'
    ]);

    Route::post('/bauf/pdf', [
        BAUFController::class,
        'generatePDF'
    ]);

    Route::get('/bauf/{id}', [
        BAUFController::class,
        'show'
    ]);

    Route::put('/bauf/{id}', [
        BAUFController::class,
        'update'
    ]);

    Route::get('/bauf/{id}/pdf', [
        BAUFController::class,
        'regeneratePDF'
    ]);

    Route::delete('/bauf/{id}', [
        BAUFController::class,
        'destroy'
    ]);

    /*
    |--------------------------------------------------------------------------
    | BAM PDF
    |--------------------------------------------------------------------------
    */

    Route::get('/bam/next-nomor', [
        BAMController::class,
        'getNextNomorSurat'
    ]);

    Route::get('/bam/history', [
        BAMController::class,
        'getHistory'
    ]);

    Route::post('/bam/pdf', [
        BAMController::class,
        'generatePDF'
    ]);

    Route::get('/bam/{id}', [
        BAMController::class,
        'show'
    ]);

    Route::put('/bam/{id}', [
        BAMController::class,
        'update'
    ]);

    Route::get('/bam/{id}/pdf', [
        BAMController::class,
        'regeneratePDF'
    ]);

    Route::delete('/bam/{id}', [
        BAMController::class,
        'destroy'
    ]);

    /*
    |--------------------------------------------------------------------------
    | SPPD PDF
    |--------------------------------------------------------------------------
    */

    Route::get('/sppd/next-nomor', [
        SPPDController::class,
        'getNextNomorSurat'
    ]);

    Route::get('/sppd/history', [
        SPPDController::class,
        'getHistory'
    ]);

    Route::post('/sppd', [
        SPPDController::class,
        'store'
    ]);

    Route::get('/sppd/{id}', [
        SPPDController::class,
        'show'
    ]);

    Route::put('/sppd/{id}', [
        SPPDController::class,
        'update'
    ]);

    Route::post('/sppd/pdf', [
        SPPDController::class,
        'generatePDF'
    ]);

    Route::get('/sppd/{id}/pdf', [
        SPPDController::class,
        'regeneratePDF'
    ]);

    Route::delete('/sppd/{id}', [
        SPPDController::class,
        'destroy'
    ]);

    /*
    |--------------------------------------------------------------------------
    | SPH PDF (Surat Penawaran Harga)
    |--------------------------------------------------------------------------
    */

    Route::get('/sph/next-nomor', [
        SPHController::class,
        'getNextNomorSurat',
    ]);

    Route::get('/sph/history', [
        SPHController::class,
        'getHistory',
    ]);

    Route::post('/sph/pdf', [
        SPHController::class,
        'generatePDF',
    ]);

    Route::get('/sph/{id}', [
        SPHController::class,
        'show',
    ]);

    Route::put('/sph/{id}', [
        SPHController::class,
        'update',
    ]);

    Route::get('/sph/{id}/pdf', [
        SPHController::class,
        'regeneratePDF',
    ]);

    Route::delete('/sph/{id}', [
        SPHController::class,
        'destroy',
    ]);

    /*
    |--------------------------------------------------------------------------
    | PO PDF (Purchase Order)
    |--------------------------------------------------------------------------
    */

    Route::get('/po/next-nomor', [
        POController::class,
        'getNextNomorSurat',
    ]);

    Route::get('/po/history', [
        POController::class,
        'getHistory',
    ]);

    Route::post('/po/pdf', [
        POController::class,
        'generatePDF',
    ]);

    Route::get('/po/{id}', [
        POController::class,
        'show',
    ]);

    Route::put('/po/{id}', [
        POController::class,
        'update',
    ]);

    Route::get('/po/{id}/pdf', [
        POController::class,
        'regeneratePDF',
    ]);

    Route::delete('/po/{id}', [
        POController::class,
        'destroy',
    ]);

    /*
    |--------------------------------------------------------------------------
    | Invoice PDF (Super Admin only)
    |--------------------------------------------------------------------------
    */

    Route::get('/invoice/next-nomor', [
        InvoiceController::class,
        'getNextNomorSurat',
    ]);

    Route::get('/invoice/history', [
        InvoiceController::class,
        'getHistory',
    ]);

    Route::post('/invoice/pdf', [
        InvoiceController::class,
        'generatePDF',
    ]);

    Route::get('/invoice/{id}', [
        InvoiceController::class,
        'show',
    ]);

    Route::put('/invoice/{id}', [
        InvoiceController::class,
        'update',
    ]);

    Route::get('/invoice/{id}/pdf', [
        InvoiceController::class,
        'regeneratePDF',
    ]);

    Route::delete('/invoice/{id}', [
        InvoiceController::class,
        'destroy',
    ]);

    /*
    |--------------------------------------------------------------------------
    | SCHEDULED BERITA ACARA (BAST, BAUF, BAM, SPH, SPPD)
    |--------------------------------------------------------------------------
    */

    Route::get('/berita-acara/scheduled', [
        ScheduledBeritaAcaraController::class,
        'index',
    ]);

    Route::post('/berita-acara/scheduled', [
        ScheduledBeritaAcaraController::class,
        'store',
    ]);

    Route::delete('/berita-acara/scheduled/{id}', [
        ScheduledBeritaAcaraController::class,
        'destroy',
    ]);

    /*
    |--------------------------------------------------------------------------
    | PENGAJUAN CUTI
    |--------------------------------------------------------------------------
    | - GET    /cuti              -> list (super_admin: semua, lainnya: milik sendiri)
    | - GET    /cuti/summary      -> ringkasan jumlah pending/approved/rejected
    | - GET    /cuti/{id}         -> detail
    | - POST   /cuti              -> ajukan cuti baru (multipart utk lampiran)
    | - POST   /cuti/{id}         -> update (pakai _method=PUT utk multipart)
    | - PUT    /cuti/{id}         -> update tanpa file
    | - POST   /cuti/{id}/approve -> super admin approve
    | - POST   /cuti/{id}/reject  -> super admin reject (alasan_penolakan)
    | - DELETE /cuti/{id}         -> hapus
    */
    Route::get('/cuti',               [CutiController::class, 'index']);
    Route::get('/cuti/summary',       [CutiController::class, 'summary']);
    Route::post('/cuti',              [CutiController::class, 'store']);
    Route::post('/cuti/{id}/approve', [CutiController::class, 'approve']);
    Route::post('/cuti/{id}/reject',  [CutiController::class, 'reject']);
    Route::get('/cuti/{id}',          [CutiController::class, 'show']);
    Route::put('/cuti/{id}',          [CutiController::class, 'update']);
    Route::post('/cuti/{id}/update',  [CutiController::class, 'update']); // utk multipart (file)
    Route::delete('/cuti/{id}',       [CutiController::class, 'destroy']);


    /*
    |--------------------------------------------------------------------------
    | RFI — Request For Information (Kontraktor)
    |--------------------------------------------------------------------------
    | POST /kontraktor/rfi/generate -> isi template & download xlsx
    */
    Route::post('/kontraktor/rfi/generate', [RfiController::class, 'generate']);

    /*
    |--------------------------------------------------------------------------
    | Work Checklist (Planning / Realisasi) & Daily Report
    |--------------------------------------------------------------------------
    */
    Route::get('/work-checklist/structure', [WorkChecklistController::class, 'structure']);
    Route::get('/work-checklist/drafts', [WorkChecklistController::class, 'indexDrafts']);
    Route::post('/work-checklist/drafts', [WorkChecklistController::class, 'storeDraft']);
    Route::get('/work-checklist/drafts/{draft}', [WorkChecklistController::class, 'showDraft']);
    Route::put('/work-checklist/drafts/{draft}', [WorkChecklistController::class, 'updateDraft']);
    Route::delete('/work-checklist/drafts/{draft}', [WorkChecklistController::class, 'destroyDraft']);
    Route::post('/work-checklist/generate', [WorkChecklistController::class, 'generate']);
    Route::get('/daily-report/drafts', [DailyReportController::class, 'indexDrafts']);
    Route::post('/daily-report/drafts', [DailyReportController::class, 'storeDraft']);
    Route::get('/daily-report/drafts/{draft}', [DailyReportController::class, 'showDraft']);
    Route::put('/daily-report/drafts/{draft}', [DailyReportController::class, 'updateDraft']);
    Route::delete('/daily-report/drafts/{draft}', [DailyReportController::class, 'destroyDraft']);
    Route::post('/daily-report/generate', [DailyReportController::class, 'generate']);

    /*
    |--------------------------------------------------------------------------
    | ACTIVITY LOGS (Super Admin only)
    |--------------------------------------------------------------------------
    */
    Route::get('/activity-logs/summary', [ActivityLogController::class, 'summary']);
    Route::get('/activity-logs/filters', [ActivityLogController::class, 'filters']);
    Route::get('/activity-logs', [ActivityLogController::class, 'index']);

    /*
    |--------------------------------------------------------------------------
    | DIVISI & MODUL MANAGEMENT
    |--------------------------------------------------------------------------
    */
    Route::post('/divisis', [DivisiController::class, 'store']);
    Route::put('/divisis/{id}', [DivisiController::class, 'update']);
    Route::post('/divisis/{id}', [DivisiController::class, 'update']);
    Route::patch('/divisis/{id}/toggle-active', [DivisiController::class, 'toggleActive']);
    Route::delete('/divisis/{id}', [DivisiController::class, 'destroy']);

});