import { Request, Response } from 'express';
import mongoose from 'mongoose'; 
import Review from '../models/review.js'; 
import RequestModel from '../models/request.js'; 
// import { IReview } from '@bootcamp/core'; 
import { IReview } from '../models/review.js';

const env: string = process.env.NODE_ENV || "dev";

interface CustomRequest extends Request {
    user?: {
        _id: string; 
        role: 'client' | 'technician';
    };
    params: {
        technicianId: string;
    };
}


//Crea una nueva reseña (POST /api/reviews)
export const createReview = async (req: CustomRequest, res: Response) => {
    try {
        const { requestId, technicianId, rating, comment } = req.body;
        const clientId = req.user?._id; 

        // 1. Verificación de permisos (se asume middleware de autenticación)
        if (req.user?.role !== 'client') {
            return res.status(403).json({ 
                message: "Acción prohibida. Solo los clientes pueden dejar reseñas." 
            });
        }
        
        // 2. Verificar Solicitud y Estado
        const request = await RequestModel.findById(requestId);

        if (!request) {
            return res.status(404).json({ message: "No se encontró la solicitud de servicio." });
        }

        //El estado debe ser 'completed'
        if (request.status !== 'completed') {
            return res.status(400).json({ message: "Solo se pueden dejar reseñas en solicitudes completadas." });
        }

        // 3. Verificar que el cliente autenticado es el dueño de la solicitud
        if (request.clientId !== clientId) { 
            return res.status(403).json({ message: "No tienes permiso para reseñar esta solicitud." });
        }

        // 4. Crear la reseña
        const newReview: IReview = await Review.create({
            requestId,
            technicianId,
            clientId, 
            rating,
            comment,
        });

        res.status(201).json({
            status: 'success',
            data: newReview,
        });

    } catch (error) {
        const errorMessage = (error as unknown as Error).message;
        let statusCode = 400;
        let message = "Error al crear la reseña";
        
        // Manejo de error de índice único (reseña duplicada)
        if ((error as any).code === 11000) { 
            statusCode = 409;
            message = "Ya existe una reseña para esta solicitud de servicio.";
        }

        res.status(statusCode).json({
            message: message,
            error: env === "dev" ? errorMessage : undefined,
        });
    }
};

//Obtiene todas las reseñas para un técnico (GET /api/reviews/technician/:id)
export const getTechnicianReviews = async (req: CustomRequest, res: Response) => {
    try {
        const { technicianId } = req.params;

        // Se mantiene la validación de formato por si acaso.
        if (!mongoose.Types.ObjectId.isValid(technicianId)) {
            return res.status(400).json({ message: "Formato de ID de Técnico inválido." });
        }

        const reviews = await Review.find({ technicianId: technicianId })
            .populate({
                path: 'clientId',
                select: 'name photo', 
            });

        res.status(200).json({
            status: 'success',
            results: reviews.length,
            data: reviews,
        });

    } catch (error) {
        const errorMessage = (error as unknown as Error).message;
        res.status(400).json({
            message: "Error al obtener reseñas",
            error: env === "dev" ? errorMessage : undefined,
        });
    }
};