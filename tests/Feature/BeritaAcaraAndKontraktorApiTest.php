<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BeritaAcaraAndKontraktorApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_berita_acara_modules_require_authentication(): void
    {
        $endpoints = [
            '/api/bam/history',
            '/api/bast/history',
            '/api/bauf/history',
            '/api/sppd/history',
            '/api/sph/history',
            '/api/po/history',
            '/api/invoice/history',
            '/api/service-reports',
            '/api/berita-acara/scheduled',
        ];

        foreach ($endpoints as $endpoint) {
            $this->getJson($endpoint)->assertStatus(401);
        }
    }

    public function test_all_berita_acara_history_and_next_nomor_endpoints_respond_ok(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'Service', 'is_active' => true]);
        Sanctum::actingAs($superAdmin);

        $modules = ['bam', 'bast', 'bauf', 'sppd', 'sph', 'po', 'invoice'];
        foreach ($modules as $mod) {
            $this->getJson("/api/{$mod}/history")->assertOk();
            $this->getJson("/api/{$mod}/next-nomor")->assertOk();
        }

        $this->getJson('/api/service-reports')->assertOk();
        $this->getJson('/api/berita-acara/scheduled')->assertOk();
    }

    public function test_kontraktor_modules_rfi_work_checklist_and_daily_report(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'Kontraktor', 'is_active' => true]);
        Sanctum::actingAs($superAdmin);

        // Work Checklist structure & drafts
        $this->getJson('/api/work-checklist/structure')->assertOk();
        $this->getJson('/api/work-checklist/drafts')->assertOk();

        // Daily Report drafts
        $this->getJson('/api/daily-report/drafts')->assertOk();

        // RFI generate endpoint responds cleanly with Excel download
        $this->postJson('/api/kontraktor/rfi/generate', [
            'nama_proyek' => 'Proyek Test RFI',
        ])->assertOk();
    }
}
