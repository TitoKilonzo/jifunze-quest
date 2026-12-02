import type { AdminUserCreateInput } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { hashPassword } from "../auth/auth.service";

export async function createAdminUser(input: AdminUserCreateInput, actorId: string) {
  const passwordHash = await hashPassword(input.temporaryPassword);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email ?? null,
        schoolIssuedId: input.schoolIssuedId ?? null,
        displayName: input.displayName,
        passwordHash,
        mustChangePassword: true,
        roles: { create: { role: { connect: { name: input.role } } } },
      },
      include: { roles: { include: { role: true } } },
    });
    await tx.auditLog.create({
      data: { actorId, action: "USER_CREATED", target: user.id },
    });
    return {
      id: user.id,
      email: user.email,
      schoolIssuedId: user.schoolIssuedId,
      displayName: user.displayName,
      roles: user.roles.map(({ role }) => role.name),
      mustChangePassword: user.mustChangePassword,
    };
  });
}
