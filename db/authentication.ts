import { prisma } from "../lib/prisma.ts";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import passport from "passport";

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

    if (!databaseUser) {
      return done(null, false, { message: "Incorrect username" });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      databaseUser.hashedPassword,
    );

    if (!passwordMatches) {
      return done(null, false, { message: "Incorrect password" });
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
