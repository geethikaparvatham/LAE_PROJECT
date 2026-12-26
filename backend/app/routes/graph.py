"""Routes for interactive graph data and Matplotlib static image export."""

from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import Response

from app.schemas.equation_schema import GraphImageResult, GraphRequest, GraphResult
from app.services.graph_service import generate_graph_data, render_matplotlib_png, render_matplotlib_png_bytes
from app.services.parser_service import parse_polynomial_equation

router = APIRouter(prefix="/api/graph", tags=["Graph"])


@router.post("", response_model=GraphResult)
async def get_graph_data(payload: GraphRequest) -> GraphResult:
    """Compute curve points, real root markers, and separated complex root data."""
    parsed = parse_polynomial_equation(payload.equation)
    return generate_graph_data(
        parsed,
        x_min=payload.x_min,
        x_max=payload.x_max,
        num_points=payload.num_points,
    )


@router.post("/plot-image", response_model=GraphImageResult)
async def get_graph_image(payload: GraphRequest) -> GraphImageResult:
    """Render a publication-quality static PNG plot using Matplotlib (base64 JSON)."""
    parsed = parse_polynomial_equation(payload.equation)
    return render_matplotlib_png(
        parsed,
        x_min=payload.x_min,
        x_max=payload.x_max,
        num_points=max(payload.num_points, 600),
    )


@router.post(
    "/generate",
    response_class=Response,
    responses={
        200: {
            "content": {"image/png": {}},
            "description": "Matplotlib PNG image of the polynomial graph with marked real roots.",
        }
    },
)
async def generate_graph_png(payload: GraphRequest) -> Response:
    """Generate and return a Matplotlib PNG graph image directly."""
    parsed = parse_polynomial_equation(payload.equation)
    png_bytes, data = render_matplotlib_png_bytes(
        parsed,
        x_min=payload.x_min,
        x_max=payload.x_max,
        num_points=max(payload.num_points, 600),
    )
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={
            "X-Real-Roots-Count": str(len(data.real_roots)),
            "X-Complex-Roots-Count": str(len(data.complex_roots)),
            "X-Plot-Range": f"[{data.x_min}, {data.x_max}]",
        },
    )
