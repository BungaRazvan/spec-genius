from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from contracts.models import ContractField, ContractFieldDiscussionComment
from contracts.serializers import ContractFieldDiscussionCommentSerializer


class ContractFieldDiscussionView(APIView):
    permission_classes = [IsAuthenticated]

    def get_field(self, request, field_id):
        tenant = getattr(request, "tenant", None)
        if not tenant:
            raise PermissionDenied("Active workspace is required.")

        field = (
            ContractField.objects.select_related("record__contract")
            .filter(
                id=field_id,
                record__contract__tenant=tenant,
                record__contract__is_defunct=False,
            )
            .first()
        )
        if not field:
            raise NotFound("Field not found.")

        contract = field.record.contract
        if not request.user.has_perm("contracts.view_contract", contract):
            raise PermissionDenied("You cannot view this field discussion.")
        return field

    def get(self, request, field_id):
        field = self.get_field(request, field_id)
        comments = field.discussion_comments.select_related("author").all()
        serializer = ContractFieldDiscussionCommentSerializer(
            comments, many=True
        )
        return Response(serializer.data)

    def post(self, request, field_id):
        field = self.get_field(request, field_id)
        serializer = ContractFieldDiscussionCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(field=field, author=request.user)
        return Response(
            ContractFieldDiscussionCommentSerializer(comment).data,
            status=201,
        )
