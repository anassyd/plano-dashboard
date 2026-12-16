<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The API answers in the client's language (Accept-Language), falling back to English. */
class LocaleTest extends TestCase
{
    use RefreshDatabase;

    public function test_errors_are_in_english_by_default(): void
    {
        User::factory()->create(['email' => 'me@example.com']);

        $this->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'nope'])
            ->assertStatus(422)
            ->assertHeader('Content-Language', 'en')
            ->assertJsonPath('errors.email.0', 'Wrong email or password.');
    }

    public function test_custom_errors_are_translated_to_arabic(): void
    {
        User::factory()->create(['email' => 'me@example.com']);

        $this->withHeader('Accept-Language', 'ar')
            ->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'nope'])
            ->assertStatus(422)
            ->assertHeader('Content-Language', 'ar')
            ->assertJsonPath('errors.email.0', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }

    public function test_validation_messages_and_field_names_are_translated(): void
    {
        $this->withHeader('Accept-Language', 'ar-EG,ar;q=0.9,en;q=0.8')
            ->postJson('/api/register', ['email' => 'not-an-email', 'password' => 'short'])
            ->assertStatus(422)
            ->assertJsonPath('errors.name.0', 'حقل الاسم مطلوب.')
            ->assertJsonPath('errors.email.0', 'حقل البريد الإلكتروني يجب أن يكون بريدًا إلكترونيًا صحيحًا.')
            ->assertJsonPath('errors.password.0', 'حقل كلمة المرور يجب أن يكون 8 أحرف على الأقل.');
    }

    public function test_framework_errors_are_translated(): void
    {
        $this->withHeader('Accept-Language', 'ar')->getJson('/api/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'يجب تسجيل الدخول.');

        Sanctum::actingAs(User::factory()->create());
        $this->withHeader('Accept-Language', 'ar')->postJson('/api/demo/reset')
            ->assertStatus(403)
            ->assertJsonPath('message', 'ليس لديك صلاحية لهذا الإجراء.');
    }

    public function test_abort_messages_are_translated(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->withHeader('Accept-Language', 'ar')->deleteJson("/api/members/{$admin->id}")
            ->assertStatus(422)
            ->assertJsonPath('message', 'لا يمكنك إزالة نفسك.');
    }

    public function test_unsupported_languages_fall_back_to_english(): void
    {
        $this->withHeader('Accept-Language', 'fr-FR')->getJson('/api/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
    }
}
