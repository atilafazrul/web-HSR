<?php

namespace Tests\Unit;

use App\Models\User;
use Tests\TestCase;

class UserModelTest extends TestCase
{
    public function test_role_normalization_handles_spaces_and_hyphens(): void
    {
        $user1 = new User(['role' => 'Super Admin']);
        $user2 = new User(['role' => 'super-admin']);
        $user3 = new User(['role' => '  ADMIN  ']);

        $this->assertSame('super_admin', $user1->role);
        $this->assertSame('super_admin', $user2->role);
        $this->assertSame('admin', $user3->role);
    }

    public function test_phone_accessor_mirrors_no_telepon(): void
    {
        $user = new User(['no_telepon' => '081234567890']);

        $this->assertSame('081234567890', $user->phone);
        $this->assertArrayHasKey('phone', $user->toArray());
    }

    public function test_password_and_remember_token_are_hidden_in_array(): void
    {
        $user = new User([
            'name' => 'Budi',
            'email' => 'budi@example.com',
            'password' => 'secret123',
        ]);

        $serialized = $user->toArray();

        $this->assertArrayNotHasKey('password', $serialized);
        $this->assertArrayNotHasKey('remember_token', $serialized);
    }
}
