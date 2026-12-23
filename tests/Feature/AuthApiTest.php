<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'tester@hsr.local',
            'password' => Hash::make('password123'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'tester@hsr.local',
            'password' => 'password123',
            'remember_me' => false,
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonPath('data.expires_in_seconds', 3600)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => ['user', 'token', 'expires_at', 'expires_in_seconds', 'remember_me'],
            ]);
    }

    public function test_remember_me_extends_token_expiration_to_seven_days(): void
    {
        User::factory()->create([
            'email' => 'remember@hsr.local',
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'remember@hsr.local',
            'password' => 'password123',
            'remember_me' => true,
        ]);

        $response->assertOk()
            ->assertJsonPath('data.remember_me', true)
            ->assertJsonPath('data.expires_in_seconds', 60 * 24 * 7 * 60);
    }

    public function test_login_fails_with_invalid_password(): void
    {
        RateLimiter::clear('wrong@hsr.local|127.0.0.1');

        User::factory()->create([
            'email' => 'wrong@hsr.local',
            'password' => Hash::make('correct-pass'),
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'wrong@hsr.local',
            'password' => 'wrong-pass',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_inactive_user_cannot_login(): void
    {
        User::factory()->create([
            'email' => 'inactive@hsr.local',
            'password' => Hash::make('password123'),
            'is_active' => false,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'inactive@hsr.local',
            'password' => 'password123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_protected_me_endpoint_requires_authentication(): void
    {
        $this->getJson('/api/me')->assertStatus(401);

        $user = User::factory()->create(['is_active' => true]);
        Sanctum::actingAs($user);

        $this->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', $user->email);
    }
}
