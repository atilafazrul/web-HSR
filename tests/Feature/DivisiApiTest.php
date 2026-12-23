<?php

namespace Tests\Feature;

use App\Models\Divisi;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DivisiApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_divisis_endpoint_resolves_legacy_png_card_to_webp(): void
    {
        Divisi::create([
            'name' => 'IT',
            'slug' => 'it',
            'description' => 'Divisi IT',
            'icon' => 'monitor',
            'image' => '/images/IT Card.png',
            'is_active' => true,
            'modules' => ['inventory', 'progres_pekerjaan'],
            'order' => 1,
        ]);

        $response = $this->getJson('/api/divisis');

        $response->assertOk()
            ->assertJsonPath('success', true);

        $items = collect($response->json('data'));
        $it = $items->firstWhere('slug', 'it');

        $this->assertNotNull($it);
        $this->assertSame('/images/IT Card.webp', $it['card_image']);
    }

    public function test_non_super_admin_cannot_create_divisi(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/divisis', [
            'name' => 'Divisi Baru',
        ]);

        $response->assertStatus(403);
    }

    public function test_super_admin_can_create_divisi(): void
    {
        $superAdmin = User::factory()->create([
            'role' => 'super_admin',
            'is_active' => true,
        ]);
        Sanctum::actingAs($superAdmin);

        $response = $this->postJson('/api/divisis', [
            'name' => 'Engineering',
            'subtitle_id' => 'Divisi Engineering',
            'icon_key' => 'layers',
            'modules' => ['inventory', 'progres_pekerjaan'],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.name', 'Engineering')
            ->assertJsonPath('data.slug', 'engineering')
            ->assertJsonPath('data.card_image', '/images/IT Card.webp');

        $this->assertDatabaseHas('divisis', [
            'name' => 'Engineering',
            'slug' => 'engineering',
        ]);
    }
}
