import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";
export declare function validateRequest(schema: ZodType): (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=validateRequest.d.ts.map