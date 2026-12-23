<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InventoryAndPembelianApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_inventory_barang_crud_flow(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'IT', 'is_active' => true]);
        Sanctum::actingAs($admin);

        // Create
        $create = $this->postJson('/api/barang', [
            'kode_barang' => 'BRG-TEST-001',
            'nama_barang' => 'Router Mikrotik',
            'kategori' => 'Networking',
            'stok' => 10,
            'lokasi' => 'Gudang IT',
        ]);
        $create->assertSuccessful();
        $id = $create->json('data.id') ?? $create->json('id');
        $this->assertNotNull($id);

        // Index & Show
        $this->getJson('/api/barang')->assertOk();
        $this->getJson("/api/barang/{$id}")->assertOk();

        // Delete
        $this->deleteJson("/api/barang/{$id}")->assertOk();
    }

    public function test_logistik_inventory_crud_flow(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'Logistik', 'is_active' => true]);
        Sanctum::actingAs($admin);

        $create = $this->postJson('/api/logistik-inventory', [
            'kode_barang' => 'LOG-TEST-001',
            'nama_barang' => 'Kardus Packing Besar',
            'kategori' => 'Packaging',
            'stok' => 50,
            'lokasi' => 'Rak A1',
        ]);
        $create->assertSuccessful();
        $id = $create->json('data.id') ?? $create->json('id');
        $this->assertNotNull($id);

        $this->getJson('/api/logistik-inventory')->assertOk();
        $this->getJson("/api/logistik-inventory/{$id}")->assertOk();
        $this->deleteJson("/api/logistik-inventory/{$id}")->assertOk();
    }

    public function test_pembelian_crud_flow(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin', 'divisi' => 'Purchasing', 'is_active' => true]);
        Sanctum::actingAs($admin);

        $create = $this->postJson('/api/pembelian', [
            'no_po' => 'PO-TEST-001',
            'nama_barang' => 'Kabel LAN Cat6',
            'supplier' => 'PT Kabel Jaya',
            'tanggal' => '2026-10-05',
            'harga' => 1500000,
            'status' => 'Diterima',
        ]);
        $create->assertSuccessful();
        $id = $create->json('data.id') ?? $create->json('id');
        $this->assertNotNull($id);

        $this->getJson('/api/pembelian')->assertOk();
        $this->getJson("/api/pembelian/{$id}")->assertOk();
        $this->deleteJson("/api/pembelian/{$id}")->assertOk();
    }
}
