<?php

namespace App\Actions\User;

use App\Services\UserService;

class UpdateAuthUser
{
    public function update($user, array $data): bool
    {
        $newData = [
            'name' => $data['name'],
            'default_project_tag_ids' => array_map('intval', $data['default_project_tag_ids'] ?? []),
        ];

        if ($user->avatar === null || $data['avatar']) {
            $newData['avatar'] = UserService::storeOrFetchAvatar($user, $data['avatar']);
        }

        return $user->update($newData);
    }
}
