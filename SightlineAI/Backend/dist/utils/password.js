import bcrypt from "bcryptjs";
export async function hashedPassword(password) {
    return bcrypt.hash(password, 12);
}
export async function comparePassword(password, hashedPassword) {
    return bcrypt.compare(password, hashedPassword);
}
//# sourceMappingURL=password.js.map