<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BiayaAndCutiApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_biaya_and_biaya_luar_projek_endpoints(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'IT', 'is_active' => true]);
        Sanctum::actingAs($superAdmin);

        // Create dashboard biaya
        $create = $this->postJson('/api/dashboard-biaya', [
            'kategori' => 'jalan',
            'nominal' => 125000,
            'keterangan' => 'Transport kunjungan klien',
            'divisi' => 'IT',
        ]);
        $create->assertSuccessful();
        $id = $create->json('data.id');
        $this->assertNotNull($id);

        // Index, Summary, Laporan Biaya Luar Projek, Rekap per Akun
        $this->getJson('/api/dashboard-biaya')->assertOk();
        $this->getJson('/api/dashboard-biaya/summary')->assertOk();
        $this->getJson('/api/dashboard-biaya/laporan')->assertOk();
        $this->getJson('/api/dashboard-biaya/rekap-per-akun?bulan=10&tahun=2026')->assertOk();

        // Delete
        $this->deleteJson("/api/dashboard-biaya/{$id}")->assertOk();
    }

    public function test_cuti_submission_and_super_admin_approval_flow(): void
    {
        $employee = User::factory()->create(['role' => 'admin', 'divisi' => 'IT', 'is_active' => true]);
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'IT', 'is_active' => true]);

        // Employee submits cuti
        Sanctum::actingAs($employee);
        $submit = $this->postJson('/api/cuti', [
            'jenis_cuti' => 'Cuti Tahunan',
            'tanggal_mulai' => '2026-11-02',
            'tanggal_selesai' => '2026-11-04',
            'alasan' => 'Acara keluarga',
        ]);
        $submit->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'pending');

        $cutiId = $submit->json('data.id');
        $this->assertNotNull($cutiId);

        // List & Summary
        $this->getJson('/api/cuti')->assertOk();
        $this->getJson('/api/cuti/summary')->assertOk();

        // Super Admin approves
        Sanctum::actingAs($superAdmin);
        $this->postJson("/api/cuti/{$cutiId}/approve", [
            'catatan_approver' => 'Disetujui',
        ])->assertOk()
            ->assertJsonPath('data.status', 'approved');
    }
}
