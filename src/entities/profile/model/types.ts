export type UserProfile = {
  avatarPath: string | null;
  createdAt: string;
  displayName: string | null;
  id: string;
  updatedAt: string;
};

export type ProfileState =
  | { status: "idle"; profile: null; message: null }
  | { status: "loading"; profile: null; message: null }
  | { status: "success"; profile: UserProfile; message: null }
  | { status: "error"; profile: null; message: string };
