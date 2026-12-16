<?php

// Arabic messages for the validation rules this API uses. Anything missing falls back to English.
return [
    'array' => 'حقل :attribute يجب أن يكون قائمة.',
    'boolean' => 'حقل :attribute يجب أن يكون صحيحًا أو خطأ.',
    'date' => 'حقل :attribute ليس تاريخًا صحيحًا.',
    'date_format' => 'حقل :attribute يجب أن يكون بالصيغة :format.',
    'email' => 'حقل :attribute يجب أن يكون بريدًا إلكترونيًا صحيحًا.',
    'exists' => 'قيمة :attribute غير موجودة.',
    'in' => 'قيمة :attribute غير صالحة.',
    'integer' => 'حقل :attribute يجب أن يكون رقمًا صحيحًا.',
    'max' => [
        'array' => 'حقل :attribute يجب ألا يحتوي على أكثر من :max عناصر.',
        'numeric' => 'حقل :attribute يجب ألا يكون أكبر من :max.',
        'string' => 'حقل :attribute يجب ألا يزيد عن :max حرفًا.',
    ],
    'min' => [
        'array' => 'حقل :attribute يجب أن يحتوي على :min عنصر على الأقل.',
        'numeric' => 'حقل :attribute يجب أن يكون :min على الأقل.',
        'string' => 'حقل :attribute يجب أن يكون :min أحرف على الأقل.',
    ],
    'regex' => 'صيغة حقل :attribute غير صحيحة.',
    'required' => 'حقل :attribute مطلوب.',
    'string' => 'حقل :attribute يجب أن يكون نصًا.',
    'unique' => 'قيمة :attribute مستخدمة بالفعل.',

    'attributes' => [
        'name' => 'الاسم',
        'email' => 'البريد الإلكتروني',
        'password' => 'كلمة المرور',
        'role' => 'الدور',
        'color' => 'اللون',
        'isAdmin' => 'المشرف',
        'description' => 'الوصف',
        'status' => 'الحالة',
        'startDate' => 'تاريخ البدء',
        'dueDate' => 'تاريخ التسليم',
        'memberIds' => 'الأعضاء',
        'title' => 'العنوان',
        'priority' => 'الأولوية',
        'projectId' => 'المشروع',
        'assigneeId' => 'المسؤول',
        'subtasks' => 'المهام الفرعية',
        'ids' => 'المهام',
        'index' => 'الترتيب',
    ],
];
