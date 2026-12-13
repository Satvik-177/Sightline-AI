import type { Request, Response, NextFunction } from "express";
export declare function signUp(req: Request, res: Response, next: NextFunction): Promise<void>;
export declare function login(req: Request, res: Response, next: NextFunction): Promise<void>;
export declare function getMe(req: Request, res: Response): Promise<void>;
export declare function logout(req: Request, res: Response): Promise<void>;
//# sourceMappingURL=auth.controller.d.ts.map