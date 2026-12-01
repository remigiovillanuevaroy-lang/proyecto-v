<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_uses_database_credentials_and_returns_the_assigned_role(): void
    {
        [$user, $role] = $this->createAccount();

        $response = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Original-password-1!',
        ])->assertOk()
            ->assertJsonPath('user.active_role.id', $role->id)
            ->assertJsonPath('requires_role_selection', false);

        $this->assertNotEmpty($response->json('token'));
        $this->assertNotSame('Original-password-1!', $user->fresh()->password);
        $this->assertNotNull($user->fresh()->last_login_at);
    }

    public function test_invalid_credentials_return_one_generic_message(): void
    {
        [$user] = $this->createAccount();

        $wrongPassword = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertUnauthorized();

        $unknownEmail = $this->postJson('/api/auth/login', [
            'email' => 'missing@example.com',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
        $malformedEmail = $this->postJson('/api/auth/login', [
            'email' => 'correo-no-valido',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
        $missingPassword = $this->postJson('/api/auth/login', [
            'email' => $user->email,
        ])->assertUnauthorized();

        $this->assertSame(
            'Usuario o contraseña incorrectos',
            $wrongPassword->json('message')
        );
        $this->assertSame($wrongPassword->json('message'), $unknownEmail->json('message'));
        $this->assertSame($wrongPassword->json('message'), $malformedEmail->json('message'));
        $this->assertSame($wrongPassword->json('message'), $missingPassword->json('message'));
    }

    public function test_fifth_failed_attempt_temporarily_locks_the_account(): void
    {
        [$user] = $this->createAccount();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/login', [
                'email' => $user->email,
                'password' => 'incorrect',
            ])->assertUnauthorized();
        }

        $this->assertNotNull($user->fresh()->locked_until);
        $this->assertSame(5, $user->fresh()->failed_login_attempts);

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Original-password-1!',
        ])->assertUnauthorized()
            ->assertJsonPath('message', 'Usuario o contraseña incorrectos');
    }

    public function test_multi_role_user_must_select_an_assigned_role(): void
    {
        [$user, $firstRole] = $this->createAccount();
        $secondRole = Role::create([
            'name' => 'Anfitriona',
            'home_screen' => 'reservas',
        ]);
        $user->roles()->attach($secondRole);

        $login = $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Original-password-1!',
        ])->assertOk()
            ->assertJsonPath('requires_role_selection', true)
            ->assertJsonPath('user.active_role', null);

        $selectionToken = $login->json('token');

        $this->withToken($selectionToken)
            ->postJson('/api/auth/select-role', ['role_id' => $firstRole->id])
            ->assertOk()
            ->assertJsonPath('user.active_role.id', $firstRole->id)
            ->assertJsonPath('requires_role_selection', false);
    }

    public function test_inactive_user_cannot_login_and_open_token_is_revoked(): void
    {
        [$user] = $this->createAccount();
        $user->forceFill(['active' => false])->save();

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'Original-password-1!',
        ])->assertUnauthorized()
            ->assertJsonPath('message', 'Usuario o contraseña incorrectos');

        $createdToken = $user->createToken('test', ['role:1']);
        $this->withToken($createdToken->plainTextToken)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $createdToken->accessToken->id]);
    }

    public function test_logout_revokes_the_current_session_token(): void
    {
        [$user, $role] = $this->createAccount();
        $token = $user->createToken('test', ["role:{$role->id}"]);

        $this->withToken($token->plainTextToken)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->accessToken->id]);
        $this->app['auth']->forgetGuards();

        $this->withToken($token->plainTextToken)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
    }

    public function test_temporary_password_must_be_changed_through_the_authenticated_api(): void
    {
        [$user, $role] = $this->createAccount();
        $user->forceFill(['must_change_password' => true])->save();
        $token = $user->createToken('test', ["role:{$role->id}"]);

        $this->withToken($token->plainTextToken)
            ->postJson('/api/auth/change-password', [
                'current_password' => 'Original-password-1!',
                'password' => 'New-password-2026!',
                'password_confirmation' => 'New-password-2026!',
            ])->assertOk();

        $this->assertFalse($user->fresh()->must_change_password);
        $this->assertTrue(Hash::check('New-password-2026!', $user->fresh()->password));
    }

    public function test_removing_the_active_role_revokes_the_stale_session_token(): void
    {
        [$user, $role] = $this->createAccount();
        $token = $user->createToken('test', ["role:{$role->id}"]);
        $user->roles()->detach($role);

        $this->withToken($token->plainTextToken)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.active_role', null)
            ->assertJsonPath('requires_role_selection', false);

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->accessToken->id]);
    }

    private function createAccount(): array
    {
        $role = Role::create([
            'name' => 'Mozo-' . fake()->unique()->numerify('###'),
            'home_screen' => 'pos_pedidos',
        ]);
        $user = User::factory()->create([
            'password' => 'Original-password-1!',
        ]);
        $user->roles()->attach($role);

        return [$user, $role];
    }
}
