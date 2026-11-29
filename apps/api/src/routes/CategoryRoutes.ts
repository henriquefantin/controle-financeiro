import type { FastifyInstance } from 'fastify';
import {
    archiveCategory,
    archiveSubcategory,
    createCategory,
    createSubcategory,
    getCategoryById,
    listCategories,
    updateCategory,
    updateSubcategory,
} from '../controllers/CategoryController.js';
import { authGuard } from '../middlewares/authGuard.js';
import {
    archiveCategorySchema,
    archiveSubcategorySchema,
    createCategorySchema,
    createSubcategorySchema,
    getCategoryByIdSchema,
    listCategoriesSchema,
    updateCategorySchema,
    updateSubcategorySchema,
} from '../middlewares/categoryValidation.js';

export async function categoryRoutes(app: FastifyInstance) {
    app.addHook('onRequest', authGuard);

    // Categorias
    app.get('/', { schema: listCategoriesSchema }, listCategories);
    app.get('/:id', { schema: getCategoryByIdSchema }, getCategoryById);
    app.post('/', { schema: createCategorySchema }, createCategory);
    app.put('/:id', { schema: updateCategorySchema }, updateCategory);
    app.patch('/:id/archive', { schema: archiveCategorySchema }, archiveCategory);

    // Subcategorias
    app.post(
        '/:categoryId/subcategories',
        { schema: createSubcategorySchema },
        createSubcategory,
    );
    app.put(
        '/:categoryId/subcategories/:subcategoryId',
        { schema: updateSubcategorySchema },
        updateSubcategory,
    );
    app.patch(
        '/:categoryId/subcategories/:subcategoryId/archive',
        { schema: archiveSubcategorySchema },
        archiveSubcategory,
    );
}