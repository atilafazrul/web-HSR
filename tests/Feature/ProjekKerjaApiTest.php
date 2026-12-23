<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProjekKerjaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_cannot_access_projek_kerja(): void
    {
        $this->getJson('/api/projek-kerja')->assertStatus(401);
        $this->postJson('/api/projek-kerja', [])->assertStatus(401);
    }

    public function test_super_admin_can_create_list_update_status_and_delete_projek(): void
    {
        $admin = User::factory()->create([
            'role' => 'super_admin',
            'divisi' => 'IT',
            'is_active' => true,
        ]);
        Sanctum::actingAs($admin);

        // Create
        $createRes = $this->postJson('/api/projek-kerja', [
            'divisi' => 'IT',
            'jenis_pekerjaan' => 'Instalasi Server HSR',
            'karyawan' => 'Budi Santoso',
            'alamat' => 'Jakarta Selatan',
            'status' => 'Dibuat',
            'start_date' => '2026-10-01',
            'problem_description' => 'Setup server baru',
        ]);

        $createRes->assertSuccessful();
        $id = $createRes->json('data.id') ?? $createRes->json('id');
        $this->assertNotNull($id);

        // List
        $listRes = $this->getJson('/api/projek-kerja');
        $listRes->assertOk();
        $this->assertTrue(
            collect($listRes->json('data'))->contains(fn ($p) => (int) ($p['id'] ?? 0) === (int) $id)
        );

        // Update status
        $this->patchJson("/api/projek-kerja/{$id}/status", [
            'status' => 'Proses Pekerjaan',
        ])->assertOk();

        // Delete
        $this->deleteJson("/api/projek-kerja/{$id}")->assertOk();
    }

    public function test_projek_kerja_validation_rejects_empty_payload(): void
    {
        $admin = User::factory()->create([
            'role' => 'super_admin',
            'is_active' => true,
        ]);
        Sanctum::actingAs($admin);

        $this->postJson('/api/projek-kerja', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['divisi', 'jenis_pekerjaan', 'karyawan', 'alamat', 'status', 'start_date']);
    }

    public function test_projek_kerja_biaya_uang_nominal_po_and_lunas_flow(): void
    {
        $superAdmin = User::factory()->create([
            'role' => 'super_admin',
            'divisi' => 'IT',
            'is_active' => true,
        ]);
        Sanctum::actingAs($superAdmin);

        $createRes = $this->postJson('/api/projek-kerja', [
            'divisi' => 'IT',
            'jenis_pekerjaan' => 'Projek Uji Biaya',
            'karyawan' => 'Budi Santoso',
            'alamat' => 'Tangerang',
            'status' => 'Proses Pekerjaan',
            'start_date' => '2026-10-10',
        ]);
        $createRes->assertSuccessful();
        $id = $createRes->json('data.id') ?? $createRes->json('id');
        $this->assertNotNull($id);

        // 1. Update biaya di dalam projek (jalan, pengeluaran, reimbursment)
        $uangRes = $this->patchJson("/api/projek-kerja/{$id}/uang", [
            'biaya_jalan_items' => [
                ['nominal' => 100000, 'keterangan' => 'Bensin & Tol', 'oleh' => $superAdmin->name],
            ],
            'biaya_pengeluaran_items' => [
                ['nominal' => 250000, 'keterangan' => 'Kabel & Konektor', 'oleh' => $superAdmin->name],
            ],
            'biaya_reimbursment_items' => [
                ['nominal' => 50000, 'keterangan' => 'Parkir Lokasi', 'oleh' => $superAdmin->name],
            ],
        ]);
        $uangRes->assertOk()
            ->assertJsonPath('success', true);

        // 2. Update Nominal PO
        $poRes = $this->patchJson("/api/projek-kerja/{$id}/nominal-po", [
            'nominal_po' => 15000000,
        ]);
        $poRes->assertOk()
            ->assertJsonPath('success', true);

        // 3. Tandai Lunas
        $lunasRes = $this->patchJson("/api/projek-kerja/{$id}/lunas", [
            'is_lunas' => true,
        ]);
        $lunasRes->assertOk()
            ->assertJsonPath('success', true);

        // 4. Setelah lunas, perubahan biaya harus ditolak (422/403)
        $blockedRes = $this->patchJson("/api/projek-kerja/{$id}/uang", [
            'biaya_jalan_items' => [
                ['nominal' => 999999, 'keterangan' => 'Coba ubah setelah lunas'],
            ],
        ]);
        $this->assertContains($blockedRes->status(), [403, 422]);
    }

    public function test_projek_kerja_detail_description_archive_unarchive_and_export_biaya(): void
    {
        $superAdmin = User::factory()->create([
            'role' => 'super_admin',
            'divisi' => 'IT',
            'is_active' => true,
        ]);
        Sanctum::actingAs($superAdmin);

        $createRes = $this->postJson('/api/projek-kerja', [
            'divisi' => 'IT',
            'jenis_pekerjaan' => 'Projek Archive Test',
            'karyawan' => 'Andi',
            'alamat' => 'Bekasi',
            'status' => 'Proses Pekerjaan',
            'start_date' => '2026-10-12',
        ]);
        $createRes->assertSuccessful();
        $id = $createRes->json('data.id') ?? $createRes->json('id');

        // Detail & Update Deskripsi
        $this->getJson("/api/projek-kerja/{$id}")->assertOk();
        $this->patchJson("/api/projek-kerja/{$id}/deskripsi", [
            'problem_description' => 'Deskripsi terbaru untuk pengujian',
        ])->assertOk();

        // Archive harus ditolak (422) jika status belum Selesai
        $this->patchJson("/api/projek-kerja/{$id}/archive")->assertStatus(422);

        // Ubah status jadi Selesai -> Archive -> Unarchive
        $this->patchJson("/api/projek-kerja/{$id}/status", ['status' => 'Selesai'])->assertOk();
        $this->patchJson("/api/projek-kerja/{$id}/archive")->assertOk();
        $this->patchJson("/api/projek-kerja/{$id}/unarchive")->assertOk();

        // Export biaya CSV
        $this->get("/api/projek-kerja/{$id}/export-biaya")->assertOk();
    }

    public function test_projek_kerja_dokumentasi_folders_photos_and_files(): void
    {
        Storage::fake('public');

        $superAdmin = User::factory()->create([
            'role' => 'super_admin',
            'divisi' => 'IT',
            'is_active' => true,
        ]);
        Sanctum::actingAs($superAdmin);

        $createRes = $this->postJson('/api/projek-kerja', [
            'divisi' => 'IT',
            'jenis_pekerjaan' => 'Projek Dokumentasi Test',
            'karyawan' => 'Andi',
            'alamat' => 'Jakarta',
            'status' => 'Proses Pekerjaan',
            'start_date' => '2026-10-15',
        ]);
        $createRes->assertSuccessful();
        $id = $createRes->json('data.id') ?? $createRes->json('id');

        // Folder Dokumentasi (photo & file)
        $this->getJson("/api/projek-kerja/{$id}/folders")->assertOk();
        $this->postJson("/api/projek-kerja/{$id}/folders", [
            'type' => 'photo',
            'folder_name' => 'Dokumentasi Lapangan',
        ])->assertSuccessful();
        $this->postJson("/api/projek-kerja/{$id}/folders", [
            'type' => 'file',
            'folder_name' => 'Berkas Kontrak',
        ])->assertSuccessful();

        // List & Upload Foto Projek
        $this->getJson("/api/projek-kerja/{$id}/photos")->assertOk();
        $this->post("/api/projek-kerja/{$id}/add-photo", [
            'photo' => UploadedFile::fake()->image('lapangan.jpg', 400, 300),
            'folder_name' => 'Dokumentasi Lapangan',
        ], ['Accept' => 'application/json'])->assertSuccessful();

        // List & Upload File Dokumen Projek
        $this->getJson("/api/projek-kerja/{$id}/files")->assertOk();
        $this->post("/api/projek-kerja/{$id}/add-file", [
            'file' => UploadedFile::fake()->create('kontrak.pdf', 100, 'application/pdf'),
            'folder_name' => 'Berkas Kontrak',
        ], ['Accept' => 'application/json'])->assertSuccessful();
    }
}
