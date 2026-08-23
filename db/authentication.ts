import { prisma } from "../lib/prisma.ts";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import passport from "passport";

const DUMMY_PASSWORD_HASH =
  "$2b$12$geEqBRIK6dGPjqq6By3BjuSR69knY8GAW3OA6xlaJqupX2g4DBalm";

declare global {
  namespace Express {
    interface User {
      id: number;
      username: string;
    }
  }
}

type SerializeDone = (error: unknown, id?: number) => void;

export const strategy = new LocalStrategy(async (username, password, done) => {
  try {
    const databaseUser = await prisma.user.findUnique({
      where: { username },
    });

    const passwordMatches = await bcrypt.compare(
      password,
      databaseUser?.hashedPassword ?? DUMMY_PASSWORD_HASH,
    );

    if (!databaseUser || !passwordMatches) {
      return done(null, false, { message: "Incorrect username or password" });
    }

    return done(null, {
      id: databaseUser.id,
      username: databaseUser.username,
    });
  } catch (err) {
    return done(err);
  }
});

export const authenticationSerialize = (
  user: Express.User,
  done: SerializeDone,
): void => {
  return done(null, user.id);
};

export const authenticationDeserialize = async (
  id: number,
  done: passport.DoneCallback,
): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
      },
    });

    return done(null, user ?? false);
  } catch (err) {
    return done(err);
  }
};
