import type { Request, Response, NextFunction } from "express";
export declare function restrictTo(...roles: string[]): (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=authorize.middleware.d.ts.map