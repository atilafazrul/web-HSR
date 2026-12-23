<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class KaryawanAndProfileApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_view_own_profile_but_cannot_view_others(): void
    {
        $user1 = User::factory()->create(['role' => 'user', 'is_active' => true]);
        $user2 = User::factory()->create(['role' => 'user', 'is_active' => true]);

        Sanctum::actingAs($user1);

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('user.id', $user1->id);

        $this->getJson("/api/profile?user_id={$user2->id}")
            ->assertStatus(403);
    }

    public function test_super_admin_can_list_karyawan_and_toggle_status(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $employee = User::factory()->create(['role' => 'user', 'divisi' => 'IT', 'is_active' => true]);

        Sanctum::actingAs($superAdmin);

        $this->getJson('/api/karyawan')
            ->assertOk();

        $this->patchJson("/api/karyawan/{$employee->id}/status", [
            'is_active' => false,
        ])->assertOk();

        $this->assertFalse((bool) $employee->fresh()->is_active);
    }

    public function test_notifications_and_activity_logs_endpoints_work(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        Sanctum::actingAs($superAdmin);

        $this->getJson('/api/notifications')->assertOk();
        $this->getJson('/api/activity-logs')->assertOk();
        $this->getJson('/api/activity-logs/summary')->assertOk();
        $this->getJson('/api/activity-logs/filters')->assertOk();
    }
}
