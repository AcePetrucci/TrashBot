const CDN = "https://cdn.discordapp.com";

interface User {
  readonly id: string;
  readonly avatar?: string | null | undefined;
}

export const defaultAvatarUrl = (userId: string) =>
  `${CDN}/embed/avatars/${Number((BigInt(userId) >> 22n) % 6n)}.png`;

export const userAvatarUrl = (user: User) => {
  if (user.avatar === null || user.avatar === undefined) {
    return defaultAvatarUrl(user.id);
  }

  return `${CDN}/avatars/${user.id}/${user.avatar}.png`;
};

export const memberAvatarUrl = (serverId: string, user: User, memberAvatar: string | null) => {
  if (memberAvatar === null) {
    return userAvatarUrl(user);
  }

  return `${CDN}/guilds/${serverId}/users/${user.id}/avatars/${memberAvatar}.png`;
};

export const serverIconUrl = (serverId: string, icon: string | null) => {
  if (icon === null) {
    return null;
  }

  return `${CDN}/icons/${serverId}/${icon}.png`;
};
